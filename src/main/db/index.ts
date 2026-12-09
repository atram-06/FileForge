import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AppSettings,
  DailyActivityPoint,
  HistoryQueryOptions,
  HistoryRecord,
  HistoryStats,
  HistoryStatus,
  PresetItem,
  ToolUsageStat,
  WorkflowDefinition
} from '../../shared/types';
import { DEFAULT_PRESETS } from '../../shared/constants';
import { getLegacyDatabaseCandidates, resolveStoragePaths } from '../storage/paths';

let sqlModulePromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let dbFilePath: string = '';

const DEFAULT_SETTINGS: AppSettings = {
  historyTrackingEnabled: true,
  historyRetentionDays: 0,
  theme: 'light',
  startWithSystem: false,
  minimizeToTray: false,
  desktopNotificationsEnabled: true,
  checkForUpdates: true,
  showResourceUsage: true,
  language: 'English (United States)',
  performanceMode: 'balanced',
  maxConcurrency: 2,
  preferGpu: true
};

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
      operationName TEXT NOT NULL DEFAULT 'File Conversion',
      inputFileName TEXT NOT NULL,
      inputPath TEXT NOT NULL,
      outputFileName TEXT NOT NULL,
      outputPath TEXT NOT NULL,
      engineId TEXT NOT NULL,
      sourceFormat TEXT NOT NULL,
      targetFormat TEXT NOT NULL,
      originalSizeBytes INTEGER NOT NULL,
      outputSizeBytes INTEGER NOT NULL,
      storageSavedBytes INTEGER NOT NULL DEFAULT 0,
      durationMs INTEGER NOT NULL,
      startedAt INTEGER NOT NULL DEFAULT 0,
      completedAt INTEGER NOT NULL DEFAULT 0,
      createdAt INTEGER NOT NULL,
      settingsJson TEXT,
      appVersion TEXT,
      status TEXT NOT NULL,
      errorMessage TEXT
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

    CREATE TABLE IF NOT EXISTS automation_workflows (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      definitionJson TEXT NOT NULL,
      updatedAt INTEGER NOT NULL
    );
  `);

  migrateHistoryColumns(db);
}

function migrateHistoryColumns(db: Database): void {
  const infoRes = db.exec('PRAGMA table_info(conversion_history);');
  const existingCols = new Set<string>();
  if (infoRes.length > 0) {
    for (const row of infoRes[0].values) {
      existingCols.add(String(row[1]));
    }
  }

  const additions: Array<{ name: string; sql: string }> = [
    { name: 'operationName', sql: "ALTER TABLE conversion_history ADD COLUMN operationName TEXT NOT NULL DEFAULT 'File Conversion';" },
    { name: 'storageSavedBytes', sql: 'ALTER TABLE conversion_history ADD COLUMN storageSavedBytes INTEGER NOT NULL DEFAULT 0;' },
    { name: 'startedAt', sql: 'ALTER TABLE conversion_history ADD COLUMN startedAt INTEGER NOT NULL DEFAULT 0;' },
    { name: 'completedAt', sql: 'ALTER TABLE conversion_history ADD COLUMN completedAt INTEGER NOT NULL DEFAULT 0;' },
    { name: 'settingsJson', sql: 'ALTER TABLE conversion_history ADD COLUMN settingsJson TEXT;' },
    { name: 'appVersion', sql: 'ALTER TABLE conversion_history ADD COLUMN appVersion TEXT;' },
    { name: 'errorMessage', sql: 'ALTER TABLE conversion_history ADD COLUMN errorMessage TEXT;' }
  ];

  let altered = false;
  for (const col of additions) {
    if (!existingCols.has(col.name)) {
      db.run(col.sql);
      altered = true;
    }
  }

  if (altered) {
    // Backfill derived columns on legacy rows
    db.run(`
      UPDATE conversion_history
      SET startedAt = CASE WHEN startedAt = 0 THEN createdAt - durationMs ELSE startedAt END,
          completedAt = CASE WHEN completedAt = 0 THEN createdAt ELSE completedAt END,
          storageSavedBytes = CASE WHEN status = 'success' AND originalSizeBytes > outputSizeBytes THEN originalSizeBytes - outputSizeBytes ELSE 0 END;
    `);
  }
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
              const origSize = Number(row[8] || 0);
              const outSize = Number(row[9] || 0);
              const dur = Number(row[10] || 0);
              const created = Number(row[11] || Date.now());
              const status = String(row[12] || 'success');
              const saved = status === 'success' && origSize > outSize ? origSize - outSize : 0;

              targetDb.run(
                `INSERT OR IGNORE INTO conversion_history
                 (id, operationName, inputFileName, inputPath, outputFileName, outputPath, engineId, sourceFormat, targetFormat, originalSizeBytes, outputSizeBytes, storageSavedBytes, durationMs, startedAt, completedAt, createdAt, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
                [
                  row[0],
                  inferOperationName(String(row[5] || ''), String(row[6] || ''), String(row[7] || '')),
                  row[1],
                  row[2],
                  row[3],
                  row[4],
                  row[5],
                  row[6],
                  row[7],
                  origSize,
                  outSize,
                  saved,
                  dur,
                  created - dur,
                  created,
                  created,
                  status
                ]
              );
              sourceAdded++;
              totalMigrated++;
            }
          }
        }
      }

      const settingsTable = legacyDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='settings';");
      if (settingsTable.length > 0 && settingsTable[0].values.length > 0) {
        const setRes = legacyDb.exec('SELECT key, value FROM settings;');
        if (setRes.length > 0) {
          for (const row of setRes[0].values) {
            targetDb.run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?);', row);
          }
        }
      }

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

export function inferOperationName(engineId: string, sourceFormat: string, targetFormat: string): string {
  const eid = engineId.toLowerCase();
  const dst = targetFormat.toLowerCase();
  const src = sourceFormat.toLowerCase();

  if (dst.includes('merge')) return 'PDF Merge';
  if (dst.includes('split')) return 'PDF Split';
  if (dst.includes('compress')) return 'PDF Compression';
  if (dst.includes('watermark')) return 'Watermarking';
  if (dst.includes('rotate')) return 'Page Rotation';
  if (dst.includes('number')) return 'Page Numbering';
  if (dst.includes('print')) return 'Print Optimization';
  if (dst.includes('enhance') || eid.includes('enhance')) return 'Image Enhancement';
  if (eid.includes('ocr') || dst.includes('ocr')) return 'OCR';
  if (eid.includes('security') && (dst.includes('enc') || dst.includes('encrypt'))) return 'Encryption';
  if (eid.includes('security') && dst.includes('decrypt')) return 'Decryption';
  if (eid.includes('automation')) return 'Automation Workflow';
  if (eid.includes('archive')) {
    return dst.includes('extract') || dst === 'folder' ? 'Archive Extraction' : 'Archive Creation';
  }
  if (eid.includes('media')) {
    const audioFmts = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'];
    if (audioFmts.includes(src) && audioFmts.includes(dst)) return 'Audio Conversion';
    if (audioFmts.includes(dst)) return 'Audio Extraction';
    return 'Video Conversion';
  }
  if (eid.includes('image')) return 'Image Editing';
  return 'File Conversion';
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
  const pruned = pruneExpiredHistoryInternal(dbInstance);

  if (seeded || migrationResult.migratedHistoryCount > 0 || pruned > 0 || !fs.existsSync(dbFilePath)) {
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

function mapRowsToHistory(columns: string[], rows: unknown[][]): HistoryRecord[] {
  return rows.map((row) => {
    const rec: Record<string, unknown> = {};
    columns.forEach((col, idx) => {
      rec[col] = row[idx];
    });
    const orig = Number(rec.originalSizeBytes || 0);
    const out = Number(rec.outputSizeBytes || 0);
    const dur = Number(rec.durationMs || 0);
    const created = Number(rec.createdAt || 0);
    const status = (String(rec.status || 'success') as HistoryStatus);
    const saved =
      rec.storageSavedBytes !== undefined && rec.storageSavedBytes !== null
        ? Number(rec.storageSavedBytes)
        : status === 'success' && orig > out
        ? orig - out
        : 0;

    return {
      id: String(rec.id),
      operationName: String(
        rec.operationName || inferOperationName(String(rec.engineId || ''), String(rec.sourceFormat || ''), String(rec.targetFormat || ''))
      ),
      inputFileName: String(rec.inputFileName || ''),
      inputPath: String(rec.inputPath || ''),
      outputFileName: String(rec.outputFileName || ''),
      outputPath: String(rec.outputPath || ''),
      engineId: String(rec.engineId || ''),
      sourceFormat: String(rec.sourceFormat || ''),
      targetFormat: String(rec.targetFormat || ''),
      originalSizeBytes: orig,
      outputSizeBytes: out,
      storageSavedBytes: saved,
      durationMs: dur,
      startedAt: Number(rec.startedAt || created - dur),
      completedAt: Number(rec.completedAt || created),
      createdAt: created,
      settingsJson: rec.settingsJson ? String(rec.settingsJson) : undefined,
      appVersion: rec.appVersion ? String(rec.appVersion) : undefined,
      status,
      errorMessage: rec.errorMessage ? String(rec.errorMessage) : undefined
    };
  });
}

export async function getHistoryRecords(query?: HistoryQueryOptions): Promise<HistoryRecord[]> {
  const db = await initializeDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (query?.search?.trim()) {
    const term = `%${query.search.trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(inputFileName) LIKE ? OR LOWER(outputFileName) LIKE ? OR LOWER(operationName) LIKE ? OR LOWER(sourceFormat) LIKE ? OR LOWER(targetFormat) LIKE ?)'
    );
    params.push(term, term, term, term, term);
  }

  if (query?.operation && query.operation !== 'all') {
    conditions.push('operationName = ?');
    params.push(query.operation);
  }

  if (query?.format && query.format !== 'all') {
    const fmt = query.format.toLowerCase();
    conditions.push('(LOWER(sourceFormat) = ? OR LOWER(targetFormat) = ?)');
    params.push(fmt, fmt);
  }

  if (query?.status && query.status !== 'all') {
    conditions.push('status = ?');
    params.push(query.status);
  }

  if (query?.dateRange && query.dateRange !== 'all') {
    const now = Date.now();
    if (query.dateRange === 'today') {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      conditions.push('createdAt >= ?');
      params.push(startOfToday.getTime());
    } else if (query.dateRange === '7d') {
      conditions.push('createdAt >= ?');
      params.push(now - 7 * 24 * 60 * 60 * 1000);
    } else if (query.dateRange === '30d') {
      conditions.push('createdAt >= ?');
      params.push(now - 30 * 24 * 60 * 60 * 1000);
    } else if (query.dateRange === 'custom') {
      if (typeof query.startDate === 'number') {
        conditions.push('createdAt >= ?');
        params.push(query.startDate);
      }
      if (typeof query.endDate === 'number') {
        conditions.push('createdAt <= ?');
        params.push(query.endDate);
      }
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderClause = 'ORDER BY createdAt DESC';
  switch (query?.sortBy) {
    case 'oldest':
      orderClause = 'ORDER BY createdAt ASC';
      break;
    case 'size_desc':
      orderClause = 'ORDER BY originalSizeBytes DESC';
      break;
    case 'saved_desc':
      orderClause = 'ORDER BY storageSavedBytes DESC';
      break;
    case 'duration_desc':
      orderClause = 'ORDER BY durationMs DESC';
      break;
    case 'name_asc':
      orderClause = 'ORDER BY LOWER(inputFileName) ASC';
      break;
    default:
      orderClause = 'ORDER BY createdAt DESC';
  }

  const limitClause = query?.limit && query.limit > 0 ? `LIMIT ${Math.floor(query.limit)}` : '';
  const sql = `SELECT * FROM conversion_history ${whereClause} ${orderClause} ${limitClause};`;
  const result = db.exec(sql, params);
  if (!result || result.length === 0) return [];
  return mapRowsToHistory(result[0].columns, result[0].values);
}

export async function addHistoryRecord(
  record: Partial<HistoryRecord> & Pick<HistoryRecord, 'id' | 'inputFileName' | 'inputPath' | 'outputFileName' | 'outputPath' | 'engineId' | 'sourceFormat' | 'targetFormat' | 'originalSizeBytes' | 'outputSizeBytes' | 'durationMs' | 'createdAt' | 'status'>,
  options?: { force?: boolean }
): Promise<boolean> {
  const db = await initializeDatabase();
  if (!options?.force) {
    const settings = getAppSettingsInternal(db);
    if (!settings.historyTrackingEnabled) {
      return false;
    }
  }

  const startedAt = record.startedAt ?? Math.max(0, record.createdAt - record.durationMs);
  const completedAt = record.completedAt ?? record.createdAt;
  const storageSavedBytes =
    record.storageSavedBytes ??
    (record.status === 'success' && record.originalSizeBytes > record.outputSizeBytes
      ? record.originalSizeBytes - record.outputSizeBytes
      : 0);
  const operationName =
    record.operationName || inferOperationName(record.engineId, record.sourceFormat, record.targetFormat);

  db.run(
    `INSERT OR IGNORE INTO conversion_history 
     (id, operationName, inputFileName, inputPath, outputFileName, outputPath, engineId, sourceFormat, targetFormat, originalSizeBytes, outputSizeBytes, storageSavedBytes, durationMs, startedAt, completedAt, createdAt, settingsJson, appVersion, status, errorMessage)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      record.id,
      operationName,
      record.inputFileName,
      record.inputPath,
      record.outputFileName,
      record.outputPath,
      record.engineId,
      record.sourceFormat,
      record.targetFormat,
      record.originalSizeBytes,
      record.outputSizeBytes,
      storageSavedBytes,
      record.durationMs,
      startedAt,
      completedAt,
      record.createdAt,
      record.settingsJson || null,
      record.appVersion || null,
      record.status,
      record.errorMessage || null
    ]
  );
  persistDatabase();
  return true;
}

export async function deleteHistoryRecord(id: string): Promise<boolean> {
  const db = await initializeDatabase();
  db.run('DELETE FROM conversion_history WHERE id = ?;', [id]);
  persistDatabase();
  return true;
}

export async function deleteHistoryRecords(ids: string[]): Promise<number> {
  if (!ids || ids.length === 0) return 0;
  const db = await initializeDatabase();
  const placeholders = ids.map(() => '?').join(',');
  db.run(`DELETE FROM conversion_history WHERE id IN (${placeholders});`, ids);
  const changes = db.getRowsModified();
  persistDatabase();
  return changes;
}

export async function clearAllHistory(): Promise<boolean> {
  const db = await initializeDatabase();
  db.run('DELETE FROM conversion_history;');
  persistDatabase();
  return true;
}

export async function getHistoryStats(): Promise<HistoryStats> {
  const records = await getHistoryRecords();
  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const weekMs = now - 7 * 24 * 60 * 60 * 1000;
  const monthMs = now - 30 * 24 * 60 * 60 * 1000;

  let successfulOperations = 0;
  let failedOperations = 0;
  let cancelledOperations = 0;
  let filesEnhanced = 0;
  let totalInputBytes = 0;
  let totalOutputBytes = 0;
  let storageSavedBytes = 0;
  let totalDuration = 0;
  let dailyCount = 0;
  let weeklyCount = 0;
  let monthlyCount = 0;

  const toolMap = new Map<string, ToolUsageStat>();
  const dayBuckets = new Map<string, DailyActivityPoint>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, { date: key, count: 0, successCount: 0, failedCount: 0 });
  }

  for (const r of records) {
    if (r.status === 'success') successfulOperations++;
    else if (r.status === 'failed') failedOperations++;
    else if (r.status === 'cancelled') cancelledOperations++;

    if (r.operationName === 'Image Enhancement' && r.status === 'success') {
      filesEnhanced++;
    }

    totalInputBytes += r.originalSizeBytes || 0;
    totalOutputBytes += r.outputSizeBytes || 0;
    storageSavedBytes += r.storageSavedBytes || 0;
    totalDuration += r.durationMs || 0;

    if (r.createdAt >= todayMs) dailyCount++;
    if (r.createdAt >= weekMs) weeklyCount++;
    if (r.createdAt >= monthMs) monthlyCount++;

    const toolKey = `${r.operationName}::${r.engineId}`;
    const existingTool = toolMap.get(toolKey);
    if (existingTool) {
      existingTool.count++;
      if (r.status === 'success') existingTool.successCount++;
    } else {
      toolMap.set(toolKey, {
        operationName: r.operationName,
        engineId: r.engineId,
        count: 1,
        successCount: r.status === 'success' ? 1 : 0
      });
    }

    const dayKey = new Date(r.createdAt).toISOString().slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.count++;
      if (r.status === 'success') bucket.successCount++;
      else if (r.status === 'failed') bucket.failedCount++;
    }
  }

  const frequentlyUsedTools = Array.from(toolMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalOperations: records.length,
    successfulOperations,
    failedOperations,
    cancelledOperations,
    filesConverted: successfulOperations,
    filesEnhanced,
    totalInputBytes,
    totalOutputBytes,
    storageSavedBytes,
    avgDurationMs: records.length > 0 ? Math.round(totalDuration / records.length) : 0,
    dailyCount,
    weeklyCount,
    monthlyCount,
    frequentlyUsedTools,
    dailySeries: Array.from(dayBuckets.values())
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeHistoryRecords(records: HistoryRecord[], format: 'csv' | 'json'): string {
  if (format === 'json') {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        recordCount: records.length,
        records
      },
      null,
      2
    );
  }

  const headers = [
    'id',
    'operationName',
    'inputFileName',
    'outputFileName',
    'sourceFormat',
    'targetFormat',
    'originalSizeBytes',
    'outputSizeBytes',
    'storageSavedBytes',
    'durationMs',
    'startedAt',
    'completedAt',
    'status',
    'appVersion',
    'errorMessage',
    'inputPath',
    'outputPath',
    'settingsJson'
  ];

  const lines = [headers.join(',')];
  for (const r of records) {
    lines.push(
      headers
        .map((h) => escapeCsvCell((r as unknown as Record<string, unknown>)[h]))
        .join(',')
    );
  }
  return lines.join('\n');
}

export async function restoreHistoryFromJson(rawJson: string): Promise<{ importedCount: number; totalInBackup: number }> {
  const parsed = JSON.parse(rawJson) as { records?: HistoryRecord[] } | HistoryRecord[];
  const records = Array.isArray(parsed) ? parsed : parsed?.records;
  if (!Array.isArray(records)) {
    throw new Error('Invalid backup format: expected a JSON array or { records: [...] } object.');
  }

  const db = await initializeDatabase();
  let importedCount = 0;
  for (const r of records) {
    if (!r || !r.id || !r.inputFileName) continue;
    const existsRes = db.exec('SELECT 1 FROM conversion_history WHERE id = ? LIMIT 1;', [r.id]);
    const alreadyExists = existsRes.length > 0 && existsRes[0].values.length > 0;
    if (!alreadyExists) {
      await addHistoryRecord(
        {
          ...r,
          outputFileName: r.outputFileName || '',
          outputPath: r.outputPath || '',
          engineId: r.engineId || 'unknown',
          sourceFormat: r.sourceFormat || '',
          targetFormat: r.targetFormat || '',
          originalSizeBytes: Number(r.originalSizeBytes || 0),
          outputSizeBytes: Number(r.outputSizeBytes || 0),
          durationMs: Number(r.durationMs || 0),
          createdAt: Number(r.createdAt || Date.now()),
          status: (r.status || 'success') as HistoryStatus
        },
        { force: true }
      );
      importedCount++;
    }
  }
  return { importedCount, totalInBackup: records.length };
}

function getAppSettingsInternal(db: Database): AppSettings {
  const res = db.exec('SELECT key, value FROM settings;');
  const map: Record<string, string> = {};
  if (res.length > 0) {
    for (const row of res[0].values) {
      map[String(row[0])] = String(row[1]);
    }
  }
  return {
    historyTrackingEnabled:
      map.historyTrackingEnabled !== undefined ? map.historyTrackingEnabled === 'true' : DEFAULT_SETTINGS.historyTrackingEnabled,
    historyRetentionDays:
      map.historyRetentionDays !== undefined ? Number(map.historyRetentionDays) : DEFAULT_SETTINGS.historyRetentionDays,
    defaultOutputDir: map.defaultOutputDir || resolveStoragePaths().defaultOutputDir,
    theme: (map.theme as 'light' | 'dark') || DEFAULT_SETTINGS.theme,
    startWithSystem: map.startWithSystem === 'true',
    minimizeToTray: map.minimizeToTray === 'true',
    desktopNotificationsEnabled:
      map.desktopNotificationsEnabled !== undefined
        ? map.desktopNotificationsEnabled === 'true'
        : DEFAULT_SETTINGS.desktopNotificationsEnabled,
    checkForUpdates: map.checkForUpdates !== undefined ? map.checkForUpdates === 'true' : DEFAULT_SETTINGS.checkForUpdates,
    showResourceUsage:
      map.showResourceUsage !== undefined ? map.showResourceUsage === 'true' : DEFAULT_SETTINGS.showResourceUsage,
    language: map.language || DEFAULT_SETTINGS.language,
    performanceMode: (map.performanceMode as AppSettings['performanceMode']) || DEFAULT_SETTINGS.performanceMode,
    maxConcurrency: map.maxConcurrency !== undefined ? Number(map.maxConcurrency) : DEFAULT_SETTINGS.maxConcurrency,
    preferGpu: map.preferGpu !== undefined ? map.preferGpu === 'true' : DEFAULT_SETTINGS.preferGpu
  };
}

function pruneExpiredHistoryInternal(db: Database): number {
  const settings = getAppSettingsInternal(db);
  if (!settings.historyRetentionDays || settings.historyRetentionDays <= 0) return 0;
  const cutoff = Date.now() - settings.historyRetentionDays * 24 * 60 * 60 * 1000;
  db.run('DELETE FROM conversion_history WHERE createdAt < ?;', [cutoff]);
  return db.getRowsModified();
}

export async function getAppSettings(): Promise<AppSettings> {
  const db = await initializeDatabase();
  return getAppSettingsInternal(db);
}

export async function updateAppSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const db = await initializeDatabase();
  const entries = Object.entries(partial) as Array<[keyof AppSettings, unknown]>;
  for (const [key, val] of entries) {
    if (val !== undefined) {
      db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?);', [key, String(val)]);
    }
  }
  if (partial.historyRetentionDays !== undefined && partial.historyRetentionDays > 0) {
    pruneExpiredHistoryInternal(db);
  }
  persistDatabase();
  return getAppSettingsInternal(db);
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

export function getDefaultWorkflowPresets(): WorkflowDefinition[] {
  const now = Date.now();
  return [
    {
      id: 'wf-preset-images-pdf-compress',
      name: 'Images → Compressed PDF → Rename',
      description: 'Combines dropped images into a single PDF, compresses it for sharing/submission, and applies a dated filename.',
      isPreset: true,
      watchEnabled: false,
      watchExtensions: ['jpg', 'jpeg', 'png', 'webp'],
      scheduleEnabled: false,
      scheduleIntervalMinutes: 60,
      notifyOnComplete: true,
      steps: [
        { id: 's1', type: 'convert', label: 'Convert Images to PDF', enabled: true, config: { targetFormat: 'pdf', mergePdf: true } },
        { id: 's2', type: 'pdf_compress', label: 'Compress PDF (Balanced)', enabled: true, config: { level: 'medium' } },
        { id: 's3', type: 'rename', label: 'Rename Final PDF', enabled: true, config: { template: 'document_{date}_{n}' } }
      ],
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'wf-preset-image-webp-organize',
      name: 'Auto Image WebP Optimizer & Organizer',
      description: 'Converts PNG/JPG photos to compressed WebP (Quality 82) and files them into dated subfolders.',
      isPreset: true,
      watchEnabled: false,
      watchExtensions: ['png', 'jpg', 'jpeg'],
      scheduleEnabled: false,
      scheduleIntervalMinutes: 30,
      notifyOnComplete: true,
      steps: [
        { id: 's1', type: 'convert', label: 'Convert to WebP', enabled: true, config: { targetFormat: 'webp', quality: 82 } },
        { id: 's2', type: 'organize', label: 'Organize by Date Folder', enabled: true, config: { mode: 'by_date' } }
      ],
      createdAt: now,
      updatedAt: now
    },
    {
      id: 'wf-preset-audio-mp3-archive',
      name: 'Audio Normalize → MP3 → Organize',
      description: 'Converts WAV/FLAC/M4A recordings into loudness-normalized 192kbps MP3 and organizes into Audio folders.',
      isPreset: true,
      watchEnabled: false,
      watchExtensions: ['wav', 'flac', 'm4a', 'ogg'],
      scheduleEnabled: false,
      scheduleIntervalMinutes: 60,
      notifyOnComplete: true,
      steps: [
        { id: 's1', type: 'convert', label: 'Convert & Normalize Audio to MP3', enabled: true, config: { targetFormat: 'mp3', bitrate: '192k', normalizeAudio: true } },
        { id: 's2', type: 'organize', label: 'Organize by File Type', enabled: true, config: { mode: 'by_type' } }
      ],
      createdAt: now,
      updatedAt: now
    }
  ];
}

export async function getAutomationWorkflows(): Promise<WorkflowDefinition[]> {
  const db = await initializeDatabase();
  const res = db.exec('SELECT definitionJson FROM automation_workflows ORDER BY updatedAt DESC;');
  if (!res || res.length === 0 || res[0].values.length === 0) {
    const defaults = getDefaultWorkflowPresets();
    for (const wf of defaults) {
      db.run(
        `INSERT OR IGNORE INTO automation_workflows (id, name, description, definitionJson, updatedAt) VALUES (?, ?, ?, ?, ?);`,
        [wf.id, wf.name, wf.description, JSON.stringify(wf), wf.updatedAt]
      );
    }
    persistDatabase();
    return defaults;
  }

  const list: WorkflowDefinition[] = [];
  for (const row of res[0].values) {
    try {
      const parsed = JSON.parse(String(row[0])) as WorkflowDefinition;
      list.push(parsed);
    } catch {
      // Skip malformed row
    }
  }
  return list;
}

export async function saveAutomationWorkflow(workflow: WorkflowDefinition): Promise<WorkflowDefinition> {
  const db = await initializeDatabase();
  const now = Date.now();
  const clean: WorkflowDefinition = {
    ...workflow,
    id: workflow.id || `wf-${crypto.randomUUID()}`,
    name: (workflow.name || 'Untitled Workflow').trim(),
    description: (workflow.description || '').trim(),
    createdAt: workflow.createdAt || now,
    updatedAt: now
  };
  db.run(
    `INSERT OR REPLACE INTO automation_workflows (id, name, description, definitionJson, updatedAt) VALUES (?, ?, ?, ?, ?);`,
    [clean.id, clean.name, clean.description, JSON.stringify(clean), clean.updatedAt]
  );
  persistDatabase();
  return clean;
}

export async function deleteAutomationWorkflow(id: string): Promise<boolean> {
  const db = await initializeDatabase();
  db.run('DELETE FROM automation_workflows WHERE id = ?;', [id]);
  const deleted = db.getRowsModified() > 0;
  if (deleted) {
    persistDatabase();
  }
  return deleted;
}
