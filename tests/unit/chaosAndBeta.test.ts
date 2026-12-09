import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DocumentEngine } from '../../engines/documents';
import { PdfEngine } from '../../engines/pdf';
import { ArchiveEngine } from '../../engines/archives';
import { SecurityEngine } from '../../engines/security';
import { ImageEngine } from '../../engines/images';
import { generateLocalDiagnosticReport } from '../../src/main/diagnostics';
import {
  addHistoryRecord,
  getHistoryRecords,
  initializeDatabase,
  resetDatabaseInstance
} from '../../src/main/db';
import { FileItem } from '../../src/shared/types';

const tempDirs: string[] = [];

function makeDir(prefix = 'ff-v080-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeItem(filePath: string, ext: string): FileItem {
  const st = fs.statSync(filePath);
  return {
    id: `c-${Math.random().toString(36).slice(2)}`,
    name: path.basename(filePath),
    path: filePath,
    size: st.size,
    extension: ext,
    lastModified: st.mtimeMs,
    status: 'idle'
  };
}

describe('v0.8.0 Chaos, Integration, Diagnostics & Upgrade Verification', () => {
  afterAll(() => {
    resetDatabaseInstance();
    for (const d of tempDirs) {
      try {
        fs.rmSync(d, { recursive: true, force: true });
      } catch {}
    }
  });

  it('handles zero-byte, corrupted, and malformed inputs gracefully without unhandled crashes', async () => {
    const dir = makeDir();
    const zeroPdf = path.join(dir, 'empty.pdf');
    const badJpg = path.join(dir, 'corrupt.jpg');
    const badZip = path.join(dir, 'corrupt.zip');
    const badEnc = path.join(dir, 'corrupt.ffenc');

    fs.writeFileSync(zeroPdf, Buffer.alloc(0));
    fs.writeFileSync(badJpg, 'not actually an image');
    fs.writeFileSync(badZip, 'PK-corrupt-garbage');
    fs.writeFileSync(badEnc, 'FFENC-SHORT');

    const pdfEngine = new PdfEngine();
    const imgEngine = new ImageEngine();
    const archEngine = new ArchiveEngine();
    const secEngine = new SecurityEngine();

    const r1 = await pdfEngine.convert(makeItem(zeroPdf, 'pdf'), 'compressed-pdf', { outputDir: dir });
    expect(r1.success).toBe(false);
    expect(r1.error).toBeTruthy();

    const r2 = await imgEngine.convert(makeItem(badJpg, 'jpg'), 'png', { outputDir: dir });
    expect(r2.success).toBe(false);
    expect(r2.error).toBeTruthy();

    const r3 = await archEngine.convert(makeItem(badZip, 'zip'), 'extract', { outputDir: path.join(dir, 'outzip') });
    expect(r3.success).toBe(false);
    expect(r3.error).toBeTruthy();

    const r4 = await secEngine.convert(makeItem(badEnc, 'ffenc'), 'decrypt', { outputDir: dir, password: 'pass' });
    expect(r4.success).toBe(false);
    expect(r4.error).toBeTruthy();
  }, 30000);

  it('processes Unicode filenames cleanly across Document, Security, and Archive pipelines', async () => {
    const dir = makeDir();
    const unicodeFile = path.join(dir, 'résumé_日本語 (copy).txt');
    fs.writeFileSync(unicodeFile, 'Unicode FileForge verification: café naïve 東京 2026.', 'utf-8');

    const docEngine = new DocumentEngine();
    const secEngine = new SecurityEngine();
    const archEngine = new ArchiveEngine();

    const pdfRes = await docEngine.convert(makeItem(unicodeFile, 'txt'), 'pdf', { outputDir: dir });
    expect(pdfRes.success).toBe(true);
    expect(fs.existsSync(pdfRes.outputPath!)).toBe(true);

    const encRes = await secEngine.convert(makeItem(unicodeFile, 'txt'), 'encrypt', {
      outputDir: dir,
      password: 'UnicodePass!2026'
    });
    expect(encRes.success).toBe(true);

    const decDir = path.join(dir, 'dec');
    fs.mkdirSync(decDir, { recursive: true });
    const decRes = await secEngine.convert(makeItem(encRes.outputPath!, 'ffenc'), 'decrypt', {
      outputDir: decDir,
      password: 'UnicodePass!2026'
    });
    expect(decRes.success).toBe(true);
    expect(fs.readFileSync(decRes.outputPath!, 'utf-8')).toContain('café');

    const zipRes = await archEngine.convert(makeItem(unicodeFile, 'txt'), 'zip', { outputDir: dir });
    expect(zipRes.success).toBe(true);
    expect(fs.existsSync(zipRes.outputPath!)).toBe(true);
  }, 30000);

  it('survives 15 MB large-file stress archiving & extraction cleanly', async () => {
    const dir = makeDir();
    const largeFile = path.join(dir, 'stress_15mb.dat');
    const fd = fs.openSync(largeFile, 'w');
    const block = Buffer.alloc(1024 * 1024, 0x33);
    for (let i = 0; i < 15; i++) {
      fs.writeSync(fd, block);
    }
    fs.closeSync(fd);

    const archEngine = new ArchiveEngine();
    const zipRes = await archEngine.convert(makeItem(largeFile, 'dat'), 'zip', { outputDir: dir });
    expect(zipRes.success).toBe(true);

    const unpackDir = path.join(dir, 'unpacked');
    const extractRes = await archEngine.convert(makeItem(zipRes.outputPath!, 'zip'), 'extract', { outputDir: unpackDir });
    expect(extractRes.success).toBe(true);
    const extracted = path.join(extractRes.outputPath || unpackDir, 'stress_15mb.dat');
    expect(fs.existsSync(extracted)).toBe(true);
    expect(fs.statSync(extracted).size).toBe(15 * 1024 * 1024);
  }, 30000);

  it('generates privacy-safe diagnostic reports and preserves local SQLite history across simulated app upgrades', async () => {
    const userData = makeDir('ff-v080-upgrade-');
    process.env.FILEFORGE_USER_DATA_DIR = userData;
    resetDatabaseInstance();
    await initializeDatabase();

    await addHistoryRecord({
      id: 'upgrade-old-070',
      operationName: 'Legacy Conversion',
      inputFileName: 'secret_personal_doc.pdf',
      inputPath: path.join(userData, 'secret_personal_doc.pdf'),
      outputFileName: 'out.docx',
      outputPath: path.join(userData, 'out.docx'),
      engineId: 'document-engine',
      sourceFormat: 'pdf',
      targetFormat: 'docx',
      originalSizeBytes: 5000,
      outputSizeBytes: 4000,
      durationMs: 120,
      createdAt: Date.now() - 10000,
      appVersion: '0.7.0',
      status: 'success'
    });

    // Simulate closing old version and launching upgraded v0.8.0 against existing userData
    resetDatabaseInstance();
    await initializeDatabase();

    await addHistoryRecord({
      id: 'upgrade-new-080',
      operationName: 'Post-Upgrade Conversion',
      inputFileName: 'new_file.txt',
      inputPath: path.join(userData, 'new_file.txt'),
      outputFileName: 'new_file.pdf',
      outputPath: path.join(userData, 'new_file.pdf'),
      engineId: 'document-engine',
      sourceFormat: 'txt',
      targetFormat: 'pdf',
      originalSizeBytes: 500,
      outputSizeBytes: 2500,
      durationMs: 80,
      createdAt: Date.now(),
      appVersion: '0.8.0',
      status: 'success'
    });

    const records = await getHistoryRecords();
    expect(records.some((r) => r.id === 'upgrade-old-070' && r.appVersion === '0.7.0')).toBe(true);
    expect(records.some((r) => r.id === 'upgrade-new-080' && r.appVersion === '0.8.0')).toBe(true);

    const report = await generateLocalDiagnosticReport();
    const serialized = JSON.stringify(report);
    expect(report.appVersion).toBeTruthy();
    expect(report.historyTotalRecords).toBeGreaterThanOrEqual(2);
    // Privacy check: user filenames must never appear in diagnostic report
    expect(serialized).not.toContain('secret_personal_doc.pdf');
    expect(serialized).not.toContain('new_file.txt');
  });
});
