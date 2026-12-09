import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { HistoryRecord, PresetItem } from '../../shared/types';
import { DEFAULT_PRESETS } from '../../shared/constants';
import { getLegacyDatabaseCandidates, resolveStoragePaths } from '../storage/paths';

let sqlModulePromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let dbFilePath: string = '';

async function getSqlModule(): Promise<SqlJsStatic> {
  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJs();
  }
  return sqlModulePromise;
}

export function getDatabaseFilePath(): string {
  return dbFilePath;
}

export function resetDatabaseInstance(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignore close error
    }
  }
  dbInstance = null;
  dbFilePath = '';
}

function createSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS conversion_history (
      id TEXT PRIMARY KEY,
      inputFileName TEXT NOT NULL,
      inputPath TEXT NOT NULL,
      outputFileName TEXT NOT NULL,
      outputPath TEXT NOT NULL,
      engineId TEXT NOT NULL,
      sourceFormat TEXT NOT NULL,
      targetFormat TEXT NOT NULL,
      originalSizeBytes INTEGER NOT NULL,
      outputSizeBytes INTEGER NOT NULL,
      durationMs INTEGER NOT NULL,
      createdAt INTEGER NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS presets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      targetFormat TEXT NOT NULL,
      maxFileSizeKB INTEGER,
      dimensionsJson TEXT,
      dpi INTEGER
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function seedDefaultPresets(db: Database): boolean {
  const countResult = db.exec('SELECT COUNT(*) as cnt FROM presets;');
  const count = (countResult[0]?.values[0]?.[0] as number) || 0;
  if (count === 0) {
    for (const preset of DEFAULT_PRESETS) {
      db.run(
        `INSERT OR IGNORE INTO presets (id, name, category, description, targetFormat, maxFileSizeKB, dimensionsJson, dpi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          preset.id,
          preset.name,
          preset.category,
          preset.description,
          preset.targetFormat,
          preset.maxFileSizeKB || null,
          preset.dimensions ? JSON.stringify(preset.dimensions) : null,
          preset.dpi || null
        ]
      );
    }
    return true;
  }
  return false;
}

/**
 * Safely migrates records from any legacy repo-local SQLite database into the
 * device-specific userData SQLite database without creating duplicate rows.
 */
export async function migrateLegacyDatabases(
  targetDb: Database,
  targetDbPath: string,
  candidates: string[] = getLegacyDatabaseCandidates()
): Promise<{ migratedHistoryCount: number; migratedSources: string[] }> {
  const SQL = await getSqlModule();
  const resolvedTarget = path.resolve(targetDbPath);
  let totalMigrated = 0;
  const migratedSources: string[] = [];

  for (const candidate of candidates) {
    const resolvedCandidate = path.resolve(candidate);
    if (resolvedCandidate === resolvedTarget || !fs.existsSync(resolvedCandidate)) {
      continue;
    }

    const sourceHash = crypto.createHash('sha256').update(resolvedCandidate).digest('hex').slice(0, 12);
    const markerKey = `legacy_migrated_${sourceHash}`;

    let legacyDb: Database | null = null;
    try {
      const buffer = fs.readFileSync(resolvedCandidate);
      legacyDb = new SQL.Database(buffer);

      // Migrate conversion_history deduplicated by primary key (id)
      const tablesRes = legacyDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='conversion_history';");
      let sourceAdded = 0;

      if (tablesRes.length > 0 && tablesRes[0].values.length > 0) {
        const histRes = legacyDb.exec(
          `SELECT id, inputFileName, inputPath, outputFileName, outputPath, engineId,
                  sourceFormat, targetFormat, originalSizeBytes, outputSizeBytes,
                  durationMs, createdAt, status
           FROM conversion_history;`
        );
        if (histRes.length > 0) {
          for (const row of histRes[0].values) {
            const existsRes = targetDb.exec('SELECT 1 FROM conversion_history WHERE id = ? LIMIT 1;', [row[0]]);
            const alreadyExists = existsRes.length > 0 && existsRes[0].values.length > 0;
            if (!alreadyExists) {
              targetDb.run(
                `INSERT OR IGNORE INTO conversion_history
                 (id, inputFileName, inputPath, outputFileName, outputPath, engineId, sourceFormat, targetFormat, originalSizeBytes, outputSizeBytes, durationMs, createdAt, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
                row
              );
              sourceAdded++;
              totalMigrated++;
            }
          }
        }
      }

      // Migrate user settings safely without overwriting newer settings
      const settingsTable = legacyDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='settings';");
      if (settingsTable.length > 0 && settingsTable[0].values.length > 0) {
        const setRes = legacyDb.exec('SELECT key, value FROM settings;');
        if (setRes.length > 0) {
          for (const row of setRes[0].values) {
            targetDb.run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?);', row);
          }
        }
      }

      // Migrate custom presets safely
      const presetsTable = legacyDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='presets';");
      if (presetsTable.length > 0 && presetsTable[0].values.length > 0) {
        const presetRes = legacyDb.exec(
          'SELECT id, name, category, description, targetFormat, maxFileSizeKB, dimensionsJson, dpi FROM presets;'
        );
        if (presetRes.length > 0) {
          for (const row of presetRes[0].values) {
            targetDb.run(
              `INSERT OR IGNORE INTO presets (id, name, category, description, targetFormat, maxFileSizeKB, dimensionsJson, dpi)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
              row
            );
          }
        }
      }

      targetDb.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?);', [
        markerKey,
        new Date().toISOString()
      ]);

      if (sourceAdded > 0) {
        migratedSources.push(resolvedCandidate);
      }
    } catch {
      // Skip unreadable/corrupted legacy file safely
    } finally {
      if (legacyDb) {
        try {
          legacyDb.close();
        } catch {
          // Ignore
        }
      }
    }
  }

  return { migratedHistoryCount: totalMigrated, migratedSources };
}

export async function initializeDatabase(
  overrideUserDataDir?: string,
  legacyCandidates?: string[]
): Promise<Database> {
  if (dbInstance && !overrideUserDataDir) return dbInstance;
  if (dbInstance && overrideUserDataDir) {
    resetDatabaseInstance();
  }

  const paths = resolveStoragePaths(overrideUserDataDir);
  dbFilePath = paths.dbFilePath;

  const SQL = await getSqlModule();
  let buffer: Buffer | null = null;
  if (fs.existsSync(dbFilePath)) {
    buffer = fs.readFileSync(dbFilePath);
  }

  dbInstance = buffer ? new SQL.Database(buffer) : new SQL.Database();
  createSchema(dbInstance);

  const seeded = seedDefaultPresets(dbInstance);
  const migrationResult = await migrateLegacyDatabases(dbInstance, dbFilePath, legacyCandidates);

  if (seeded || migrationResult.migratedHistoryCount > 0 || !fs.existsSync(dbFilePath)) {
    persistDatabase();
  }

  return dbInstance;
}

export function persistDatabase(): void {
  if (!dbInstance || !dbFilePath) return;
  const dir = path.dirname(dbFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${dbFilePath}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, dbFilePath);
}

export async function getHistoryRecords(): Promise<HistoryRecord[]> {
  const db = await initializeDatabase();
  const result = db.exec('SELECT * FROM conversion_history ORDER BY createdAt DESC LIMIT 50;');
  if (!result || result.length === 0) return [];

  const columns = result[0].columns;
  const rows = result[0].values;
  return rows.map((row) => {
    const record: Record<string, unknown> = {};
    columns.forEach((col, idx) => {
      record[col] = row[idx];
    });
    return record as unknown as HistoryRecord;
  });
}

export async function addHistoryRecord(record: HistoryRecord): Promise<void> {
  const db = await initializeDatabase();
  db.run(
    `INSERT OR IGNORE INTO conversion_history 
     (id, inputFileName, inputPath, outputFileName, outputPath, engineId, sourceFormat, targetFormat, originalSizeBytes, outputSizeBytes, durationMs, createdAt, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      record.id,
      record.inputFileName,
      record.inputPath,
      record.outputFileName,
      record.outputPath,
      record.engineId,
      record.sourceFormat,
      record.targetFormat,
      record.originalSizeBytes,
      record.outputSizeBytes,
      record.durationMs,
      record.createdAt,
      record.status
    ]
  );
  persistDatabase();
}

export async function clearAllHistory(): Promise<boolean> {
  const db = await initializeDatabase();
  db.run('DELETE FROM conversion_history;');
  persistDatabase();
  return true;
}

export async function getStoredPresets(): Promise<PresetItem[]> {
  const db = await initializeDatabase();
  const result = db.exec('SELECT * FROM presets;');
  if (!result || result.length === 0) return DEFAULT_PRESETS;

  const columns = result[0].columns;
  const rows = result[0].values;
  return rows.map((row) => {
    const obj: Record<string, unknown> = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    return {
      id: String(obj.id),
      name: String(obj.name),
      category: obj.category as PresetItem['category'],
      description: String(obj.description),
      targetFormat: String(obj.targetFormat),
      maxFileSizeKB: obj.maxFileSizeKB ? Number(obj.maxFileSizeKB) : undefined,
      dimensions: obj.dimensionsJson ? JSON.parse(String(obj.dimensionsJson)) : undefined,
      dpi: obj.dpi ? Number(obj.dpi) : undefined
    };
  });
}
