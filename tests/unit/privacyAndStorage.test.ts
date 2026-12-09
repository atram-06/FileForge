import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import initSqlJs from 'sql.js';
import {
  resolveStoragePaths,
  getLegacyDatabaseCandidates,
  cleanupTempDirectory
} from '../../src/main/storage/paths';
import {
  initializeDatabase,
  addHistoryRecord,
  getHistoryRecords,
  resetDatabaseInstance,
  getDatabaseFilePath
} from '../../src/main/db';

const tempDirsToCleanup: string[] = [];

function createTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirsToCleanup.push(dir);
  return dir;
}

afterEach(() => {
  resetDatabaseInstance();
  while (tempDirsToCleanup.length > 0) {
    const dir = tempDirsToCleanup.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors on Windows
    }
  }
});

describe('v0.3.1 Privacy & Device Data Isolation', () => {
  it('stores runtime database, logs, and temp files outside the Git repository', () => {
    const repoRoot = path.resolve(process.cwd());
    const paths = resolveStoragePaths();

    expect(paths.userDataDir.startsWith(repoRoot)).toBe(false);
    expect(paths.dbFilePath.startsWith(repoRoot)).toBe(false);
    expect(paths.logsDir.startsWith(repoRoot)).toBe(false);
    expect(paths.tempDir.startsWith(repoRoot)).toBe(false);
  });

  it('maintains completely independent SQLite history across simulated Device A and Device B', async () => {
    const deviceADir = createTempDir('fileforge-device-a-');
    const deviceBDir = createTempDir('fileforge-device-b-');

    // Device A creates local history
    await initializeDatabase(deviceADir, []);
    await addHistoryRecord({
      id: 'op-device-a-1',
      inputFileName: 'device_a_secret.pdf',
      inputPath: 'C:\\DeviceA\\device_a_secret.pdf',
      outputFileName: 'device_a_secret.docx',
      outputPath: 'C:\\DeviceA\\device_a_secret.docx',
      engineId: 'document-studio-engine',
      sourceFormat: 'pdf',
      targetFormat: 'docx',
      originalSizeBytes: 2048,
      outputSizeBytes: 1024,
      durationMs: 120,
      createdAt: Date.now(),
      status: 'success'
    });

    const deviceAHistory = await getHistoryRecords();
    expect(deviceAHistory).toHaveLength(1);
    expect(deviceAHistory[0].inputFileName).toBe('device_a_secret.pdf');
    expect(getDatabaseFilePath()).toBe(path.join(deviceADir, 'fileforge.sqlite'));

    // Device B clones repo and initializes fresh local DB
    resetDatabaseInstance();
    await initializeDatabase(deviceBDir, []);
    const deviceBInitial = await getHistoryRecords();
    expect(deviceBInitial).toHaveLength(0);

    // Device B creates its own independent history
    await addHistoryRecord({
      id: 'op-device-b-1',
      inputFileName: 'device_b_notes.txt',
      inputPath: 'C:\\DeviceB\\device_b_notes.txt',
      outputFileName: 'device_b_notes.pdf',
      outputPath: 'C:\\DeviceB\\device_b_notes.pdf',
      engineId: 'document-studio-engine',
      sourceFormat: 'txt',
      targetFormat: 'pdf',
      originalSizeBytes: 512,
      outputSizeBytes: 900,
      durationMs: 80,
      createdAt: Date.now(),
      status: 'success'
    });

    const deviceBHistory = await getHistoryRecords();
    expect(deviceBHistory).toHaveLength(1);
    expect(deviceBHistory[0].inputFileName).toBe('device_b_notes.txt');

    // Re-open Device A: Device A still retains only its own history
    resetDatabaseInstance();
    await initializeDatabase(deviceADir, []);
    const deviceAReloaded = await getHistoryRecords();
    expect(deviceAReloaded).toHaveLength(1);
    expect(deviceAReloaded[0].id).toBe('op-device-a-1');
  });

  it('migrates legacy repo-local history safely without duplicating records on repeated runs', async () => {
    const legacyDir = createTempDir('fileforge-legacy-');
    const legacyDbPath = path.join(legacyDir, 'fileforge.sqlite');
    const newUserDataDir = createTempDir('fileforge-new-userdata-');

    // Create a legacy SQLite DB with 1 history record
    const SQL = await initSqlJs();
    const legacyDb = new SQL.Database();
    legacyDb.run(`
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
    legacyDb.run(
      `INSERT INTO conversion_history VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'legacy-job-1',
        'migrated_doc.txt',
        'D:\\Docs\\migrated_doc.txt',
        'migrated_doc.pdf',
        'D:\\Docs\\migrated_doc.pdf',
        'document-studio-engine',
        'txt',
        'pdf',
        100,
        500,
        45,
        1700000000000,
        'success'
      ]
    );
    fs.writeFileSync(legacyDbPath, Buffer.from(legacyDb.export()));
    legacyDb.close();

    // First initialization migrates the legacy record
    await initializeDatabase(newUserDataDir, [legacyDbPath]);
    const firstHistory = await getHistoryRecords();
    expect(firstHistory).toHaveLength(1);
    expect(firstHistory[0].id).toBe('legacy-job-1');

    // Second initialization must NOT duplicate the record
    resetDatabaseInstance();
    await initializeDatabase(newUserDataDir, [legacyDbPath]);
    const secondHistory = await getHistoryRecords();
    expect(secondHistory).toHaveLength(1);
    expect(secondHistory[0].id).toBe('legacy-job-1');
  });

  it('lists legacy database candidates and cleans temp directories safely', () => {
    const fakeRepo = createTempDir('fileforge-fakerepo-');
    const candidates = getLegacyDatabaseCandidates(fakeRepo);
    expect(candidates.some((c) => c.includes('.fileforge_data'))).toBe(true);

    const tmpWork = createTempDir('fileforge-tmpclean-');
    fs.writeFileSync(path.join(tmpWork, 'temp1.tmp'), 'junk');
    const removed = cleanupTempDirectory(tmpWork);
    expect(removed).toBe(1);
    expect(fs.readdirSync(tmpWork)).toHaveLength(0);
  });
});
