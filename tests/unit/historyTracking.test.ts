import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs from 'sql.js';
import {
  initializeDatabase,
  addHistoryRecord,
  getHistoryRecords,
  getHistoryStats,
  deleteHistoryRecord,
  deleteHistoryRecords,
  clearAllHistory,
  serializeHistoryRecords,
  restoreHistoryFromJson,
  getAppSettings,
  updateAppSettings,
  resetDatabaseInstance
} from '../../src/main/db';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  resetDatabaseInstance();
  while (tempDirs.length > 0) {
    const d = tempDirs.pop()!;
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
});

describe('v0.3.2 Complete Local History & Activity Tracking', () => {
  it('tracks full operation metadata, filters, sorts, and computes real dashboard stats', async () => {
    const dir = makeTempDir('ff-hist-');
    await initializeDatabase(dir, []);

    const now = Date.now();
    await addHistoryRecord({
      id: 'op-1',
      operationName: 'PDF Compression',
      inputFileName: 'lecture_notes.pdf',
      inputPath: 'C:\\Docs\\lecture_notes.pdf',
      outputFileName: 'lecture_notes_compressed.pdf',
      outputPath: 'C:\\Docs\\lecture_notes_compressed.pdf',
      engineId: 'pdf-studio-engine',
      sourceFormat: 'pdf',
      targetFormat: 'compress',
      originalSizeBytes: 10000,
      outputSizeBytes: 4000,
      durationMs: 320,
      startedAt: now - 320,
      completedAt: now,
      createdAt: now,
      settingsJson: JSON.stringify({ quality: 'balanced' }),
      appVersion: '0.3.2',
      status: 'success'
    });

    await addHistoryRecord({
      id: 'op-2',
      operationName: 'Image Enhancement',
      inputFileName: 'photo.png',
      inputPath: 'C:\\Pics\\photo.png',
      outputFileName: 'photo_enhanced.png',
      outputPath: 'C:\\Pics\\photo_enhanced.png',
      engineId: 'image-enhance-engine',
      sourceFormat: 'png',
      targetFormat: 'enhance',
      originalSizeBytes: 5000,
      outputSizeBytes: 5500,
      durationMs: 900,
      createdAt: now - 2 * 24 * 60 * 60 * 1000,
      appVersion: '0.3.2',
      status: 'success'
    });

    await addHistoryRecord({
      id: 'op-3',
      operationName: 'Video Conversion',
      inputFileName: 'corrupt.mkv',
      inputPath: 'C:\\Video\\corrupt.mkv',
      outputFileName: '',
      outputPath: '',
      engineId: 'media-studio-engine',
      sourceFormat: 'mkv',
      targetFormat: 'mp4',
      originalSizeBytes: 20000,
      outputSizeBytes: 0,
      durationMs: 120,
      createdAt: now - 10 * 24 * 60 * 60 * 1000,
      appVersion: '0.3.2',
      status: 'failed',
      errorMessage: 'Invalid stream header'
    });

    await addHistoryRecord({
      id: 'op-4',
      operationName: 'Archive Creation',
      inputFileName: 'bundle.zip',
      inputPath: 'C:\\Data\\bundle.zip',
      outputFileName: '',
      outputPath: '',
      engineId: 'archive-studio-engine',
      sourceFormat: 'txt',
      targetFormat: 'zip',
      originalSizeBytes: 1024,
      outputSizeBytes: 0,
      durationMs: 50,
      createdAt: now - 40 * 24 * 60 * 60 * 1000,
      appVersion: '0.3.2',
      status: 'cancelled',
      errorMessage: 'Cancelled by user'
    });

    // Search & filter tests
    const searchRes = await getHistoryRecords({ search: 'Compression' });
    expect(searchRes).toHaveLength(1);
    expect(searchRes[0].id).toBe('op-1');
    expect(searchRes[0].storageSavedBytes).toBe(6000);
    expect(searchRes[0].appVersion).toBe('0.3.2');

    const failedRes = await getHistoryRecords({ status: 'failed' });
    expect(failedRes).toHaveLength(1);
    expect(failedRes[0].errorMessage).toBe('Invalid stream header');

    const formatRes = await getHistoryRecords({ format: 'png' });
    expect(formatRes).toHaveLength(1);
    expect(formatRes[0].id).toBe('op-2');

    const weekRes = await getHistoryRecords({ dateRange: '7d' });
    expect(weekRes).toHaveLength(2);

    const sortedByName = await getHistoryRecords({ sortBy: 'name_asc' });
    expect(sortedByName.map((r) => r.inputFileName)).toEqual([
      'bundle.zip',
      'corrupt.mkv',
      'lecture_notes.pdf',
      'photo.png'
    ]);

    // Dashboard stats check
    const stats = await getHistoryStats();
    expect(stats.totalOperations).toBe(4);
    expect(stats.successfulOperations).toBe(2);
    expect(stats.failedOperations).toBe(1);
    expect(stats.cancelledOperations).toBe(1);
    expect(stats.filesEnhanced).toBe(1);
    expect(stats.storageSavedBytes).toBe(6000);
    expect(stats.dailyCount).toBe(1);
    expect(stats.weeklyCount).toBe(2);
    expect(stats.monthlyCount).toBe(3);
    expect(stats.frequentlyUsedTools.length).toBeGreaterThan(0);
  });

  it('deletes individual/bulk/all records without touching actual user files on disk', async () => {
    const dir = makeTempDir('ff-hist-del-');
    const filesDir = makeTempDir('ff-user-files-');
    const inputFile = path.join(filesDir, 'keep_input.txt');
    const outputFile = path.join(filesDir, 'keep_output.pdf');
    fs.writeFileSync(inputFile, 'original');
    fs.writeFileSync(outputFile, 'converted');

    await initializeDatabase(dir, []);
    for (let i = 1; i <= 3; i++) {
      await addHistoryRecord({
        id: `del-${i}`,
        inputFileName: `file${i}.txt`,
        inputPath: inputFile,
        outputFileName: `file${i}.pdf`,
        outputPath: outputFile,
        engineId: 'document-studio-engine',
        sourceFormat: 'txt',
        targetFormat: 'pdf',
        originalSizeBytes: 8,
        outputSizeBytes: 9,
        durationMs: 10,
        createdAt: Date.now() + i,
        status: 'success'
      });
    }

    await deleteHistoryRecord('del-1');
    expect(await getHistoryRecords()).toHaveLength(2);

    const removed = await deleteHistoryRecords(['del-2']);
    expect(removed).toBe(1);
    expect(await getHistoryRecords()).toHaveLength(1);

    await clearAllHistory();
    expect(await getHistoryRecords()).toHaveLength(0);

    // Original and output files MUST remain intact
    expect(fs.existsSync(inputFile)).toBe(true);
    expect(fs.existsSync(outputFile)).toBe(true);
  });

  it('exports CSV/JSON and restores backups safely without duplicates', async () => {
    const dir = makeTempDir('ff-hist-exp-');
    await initializeDatabase(dir, []);

    await addHistoryRecord({
      id: 'exp-1',
      operationName: 'File Conversion',
      inputFileName: 'report, "final".txt',
      inputPath: 'D:\\report.txt',
      outputFileName: 'report.pdf',
      outputPath: 'D:\\report.pdf',
      engineId: 'document-studio-engine',
      sourceFormat: 'txt',
      targetFormat: 'pdf',
      originalSizeBytes: 200,
      outputSizeBytes: 150,
      durationMs: 42,
      createdAt: 1700000000000,
      status: 'success'
    });

    const records = await getHistoryRecords();
    const csv = serializeHistoryRecords(records, 'csv');
    expect(csv).toContain('"report, ""final"".txt"');

    const backupJson = serializeHistoryRecords(records, 'json');
    await clearAllHistory();
    expect(await getHistoryRecords()).toHaveLength(0);

    const res1 = await restoreHistoryFromJson(backupJson);
    expect(res1.importedCount).toBe(1);

    // Restoring same backup again creates 0 duplicates
    const res2 = await restoreHistoryFromJson(backupJson);
    expect(res2.importedCount).toBe(0);
    expect(await getHistoryRecords()).toHaveLength(1);
  });

  it('respects disable-history-tracking and retention settings across restarts', async () => {
    const dir = makeTempDir('ff-hist-settings-');
    await initializeDatabase(dir, []);

    await updateAppSettings({ historyTrackingEnabled: false, historyRetentionDays: 30 });
    const addedWhenDisabled = await addHistoryRecord({
      id: 'skip-1',
      inputFileName: 'secret.txt',
      inputPath: 'C:\\secret.txt',
      outputFileName: 'secret.pdf',
      outputPath: 'C:\\secret.pdf',
      engineId: 'document-studio-engine',
      sourceFormat: 'txt',
      targetFormat: 'pdf',
      originalSizeBytes: 100,
      outputSizeBytes: 200,
      durationMs: 10,
      createdAt: Date.now(),
      status: 'success'
    });
    expect(addedWhenDisabled).toBe(false);
    expect(await getHistoryRecords()).toHaveLength(0);

    // Simulate restart and verify settings persisted
    resetDatabaseInstance();
    await initializeDatabase(dir, []);
    const reloadedSettings = await getAppSettings();
    expect(reloadedSettings.historyTrackingEnabled).toBe(false);
    expect(reloadedSettings.historyRetentionDays).toBe(30);

    // Re-enable, add an old record and prune with 30-day retention
    await updateAppSettings({ historyTrackingEnabled: true, historyRetentionDays: 0 });
    await addHistoryRecord({
      id: 'old-rec',
      inputFileName: 'old.txt',
      inputPath: 'C:\\old.txt',
      outputFileName: 'old.pdf',
      outputPath: 'C:\\old.pdf',
      engineId: 'document-studio-engine',
      sourceFormat: 'txt',
      targetFormat: 'pdf',
      originalSizeBytes: 100,
      outputSizeBytes: 200,
      durationMs: 10,
      createdAt: Date.now() - 45 * 24 * 60 * 60 * 1000,
      status: 'success'
    });
    expect(await getHistoryRecords()).toHaveLength(1);

    await updateAppSettings({ historyRetentionDays: 30 });
    expect(await getHistoryRecords()).toHaveLength(0);
  });

  it('automatically upgrades legacy v0.3.0 SQLite schemas without losing existing records', async () => {
    const dir = makeTempDir('ff-hist-upgrade-');
    const dbPath = path.join(dir, 'fileforge.sqlite');

    const SQL = await initSqlJs();
    const legacy = new SQL.Database();
    legacy.run(`
      CREATE TABLE conversion_history (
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
    `);
    legacy.run(
      `INSERT INTO conversion_history VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'v030-job',
        'notes.pdf',
        'D:\\notes.pdf',
        'notes.docx',
        'D:\\notes.docx',
        'document-studio-engine',
        'pdf',
        'docx',
        1500,
        900,
        250,
        1700000000000,
        'success'
      ]
    );
    fs.writeFileSync(dbPath, Buffer.from(legacy.export()));
    legacy.close();

    await initializeDatabase(dir, []);
    const records = await getHistoryRecords();
    expect(records).toHaveLength(1);
    expect(records[0].id).toBe('v030-job');
    expect(records[0].storageSavedBytes).toBe(600);
    expect(records[0].operationName).toBe('File Conversion');
  });
});
