import initSqlJs, { Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { HistoryRecord, PresetItem } from '../../shared/types';
import { DEFAULT_PRESETS } from '../../shared/constants';

let dbInstance: Database | null = null;
let dbFilePath: string = '';

export async function initializeDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;

  const userDataDir = app ? app.getPath('userData') : path.resolve(process.cwd(), '.fileforge_data');
  if (!fs.existsSync(userDataDir)) {
    fs.mkdirSync(userDataDir, { recursive: true });
  }

  dbFilePath = path.join(userDataDir, 'fileforge.sqlite');

  const SQL = await initSqlJs();
  let buffer: Buffer | null = null;
  if (fs.existsSync(dbFilePath)) {
    buffer = fs.readFileSync(dbFilePath);
  }

  dbInstance = buffer ? new SQL.Database(buffer) : new SQL.Database();

  // Create tables
  dbInstance.run(`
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

  // Seed default presets if table is empty
  const countResult = dbInstance.exec('SELECT COUNT(*) as cnt FROM presets;');
  const count = countResult[0]?.values[0]?.[0] as number;
  if (count === 0) {
    for (const preset of DEFAULT_PRESETS) {
      dbInstance.run(
        `INSERT INTO presets (id, name, category, description, targetFormat, maxFileSizeKB, dimensionsJson, dpi)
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
    persistDatabase();
  }

  return dbInstance;
}

export function persistDatabase(): void {
  if (!dbInstance || !dbFilePath) return;
  const data = dbInstance.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbFilePath, buffer);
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
    `INSERT INTO conversion_history 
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
