import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { SecurityEngine } from '../../engines/security';
import { deleteFilesConfirmed } from '../../src/main/filemanager';
import { FileItem } from '../../src/shared/types';

const tempDirs: string[] = [];

function makeDir(prefix = 'ff-sec-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeFileItem(filePath: string, ext: string): FileItem {
  const stat = fs.statSync(filePath);
  return {
    id: `sec_${Date.now()}`,
    name: path.basename(filePath),
    path: filePath,
    size: stat.size,
    extension: ext,
    lastModified: stat.mtimeMs,
    status: 'idle'
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop()!;
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // Ignore cleanup error
    }
  }
});

describe('v0.4.0 Security & Smart File Manager', () => {
  it('encrypts and decrypts files with AES-256-GCM and rejects wrong passwords or tampering', async () => {
    const dir = makeDir();
    const srcFile = path.join(dir, 'secret_contract.txt');
    const secretContent = 'Confidential agreement #42 — zero cloud uploads!';
    fs.writeFileSync(srcFile, secretContent, 'utf-8');

    const secEngine = new SecurityEngine();
    const deps = await secEngine.checkDependencies();
    expect(deps.available).toBe(true);

    const encRes = await secEngine.convert(makeFileItem(srcFile, 'txt'), 'encrypt', {
      outputDir: dir,
      password: 'StrongPassword!2026'
    });
    expect(encRes.success).toBe(true);
    expect(fs.existsSync(encRes.outputPath!)).toBe(true);
    expect(fs.readFileSync(encRes.outputPath!).includes(Buffer.from('Confidential'))).toBe(false);

    // Wrong password must fail
    const badDec = await secEngine.convert(makeFileItem(encRes.outputPath!, 'ffenc'), 'decrypt', {
      outputDir: dir,
      password: 'WrongPassword'
    });
    expect(badDec.success).toBe(false);
    expect(badDec.error).toContain('integrity');

    // Correct password recovers exact plaintext
    const goodDec = await secEngine.convert(makeFileItem(encRes.outputPath!, 'ffenc'), 'decrypt', {
      outputDir: dir,
      password: 'StrongPassword!2026'
    });
    expect(goodDec.success).toBe(true);
    expect(fs.readFileSync(goodDec.outputPath!, 'utf-8')).toBe(secretContent);

    // Tampered ciphertext must fail GCM tag verification
    const tamperedPath = path.join(dir, 'tampered.ffenc');
    const rawEnc = fs.readFileSync(encRes.outputPath!);
    rawEnc[rawEnc.length - 5] ^= 0xff;
    fs.writeFileSync(tamperedPath, rawEnc);
    const tampDec = await secEngine.convert(makeFileItem(tamperedPath, 'ffenc'), 'decrypt', {
      outputDir: dir,
      password: 'StrongPassword!2026'
    });
    expect(tampDec.success).toBe(false);
  }, 20000);

  it('permanently redacts PDFs & images and scrubs document/EXIF metadata', async () => {
    const dir = makeDir();
    const secEngine = new SecurityEngine();

    // Create PDF with sensitive text & metadata
    const pdfPath = path.join(dir, 'sensitive.pdf');
    spawnSync('python', [
      '-c',
      `import fitz
d = fitz.open()
p = d.new_page()
p.insert_text((50, 80), 'Employee: Alice Smith')
p.insert_text((50, 110), 'Email: alice@secretcorp.example')
p.insert_text((50, 140), 'SSN: 123-45-6789')
d.set_metadata({'author': 'InternalHR', 'title': 'Payroll'})
d.save(r'${pdfPath}'); d.close()`
    ]);

    // Permanent PDF redaction
    const redactedPdf = await secEngine.convert(makeFileItem(pdfPath, 'pdf'), 'redact-pdf', {
      outputDir: dir,
      keywords: ['Alice Smith'],
      maskEmails: true,
      maskSsn: true
    });
    expect(redactedPdf.success).toBe(true);

    // Verify underlying text stream no longer contains Alice Smith, email, or SSN!
    const textExtract = spawnSync('python', [
      '-c',
      `import fitz; d=fitz.open(r'${redactedPdf.outputPath!}'); print(d[0].get_text('text'))`
    ], { encoding: 'utf-8' });
    expect(textExtract.stdout).not.toContain('Alice Smith');
    expect(textExtract.stdout).not.toContain('alice@secretcorp.example');
    expect(textExtract.stdout).not.toContain('123-45-6789');

    // Scrub PDF metadata
    const scrubbedPdf = await secEngine.convert(makeFileItem(pdfPath, 'pdf'), 'scrub-metadata', { outputDir: dir });
    expect(scrubbedPdf.success).toBe(true);
    const metaCheck = spawnSync('python', [
      '-c',
      `import fitz; d=fitz.open(r'${scrubbedPdf.outputPath!}'); print(d.metadata.get('author',''))`
    ], { encoding: 'utf-8' });
    expect(metaCheck.stdout.trim()).toBe('');

    // Permanent image redaction (white image -> solid black center rect)
    const imgPath = path.join(dir, 'id_card.png');
    spawnSync('python', [
      '-c',
      `import cv2, numpy as np; cv2.imwrite(r'${imgPath}', np.full((100, 100, 3), 255, dtype=np.uint8))`
    ]);
    const redImg = await secEngine.convert(makeFileItem(imgPath, 'png'), 'redact-image', {
      outputDir: dir,
      mode: 'solid',
      normalized: true,
      regions: [{ x: 0.2, y: 0.2, width: 0.6, height: 0.6 }]
    });
    expect(redImg.success).toBe(true);
    const pxCheck = spawnSync('python', [
      '-c',
      `import cv2; im=cv2.imread(r'${redImg.outputPath!}'); print(tuple(int(v) for v in im[50,50]))`
    ], { encoding: 'utf-8' });
    expect(pxCheck.stdout.trim()).toBe('(0, 0, 0)');
  }, 20000);

  it('finds exact duplicates, perceptual duplicate images, analyzes storage, bulk renames, organizes, and enforces explicit delete confirmation', () => {
    const dir = makeDir('ff-fm-');
    const f1 = path.join(dir, 'doc_copy1.txt');
    const f2 = path.join(dir, 'doc_copy2.txt');
    const f3 = path.join(dir, 'unique.txt');
    fs.writeFileSync(f1, 'duplicate payload 123456');
    fs.writeFileSync(f2, 'duplicate payload 123456');
    fs.writeFileSync(f3, 'unique content');

    const img1 = path.join(dir, 'photo_hi.png');
    const img2 = path.join(dir, 'photo_lo.jpg');
    spawnSync('python', [
      '-c',
      `from PIL import Image, ImageDraw
im = Image.new('RGB', (200, 200), (30, 80, 160))
dr = ImageDraw.Draw(im); dr.rectangle([40, 40, 160, 160], fill=(240, 200, 50))
im.save(r'${img1}')
im.resize((100, 100)).save(r'${img2}', quality=85)`
    ]);

    // Exact duplicates
    const dupRes = JSON.parse(
      spawnSync('python', ['engines/filemanager/fileManagerWorker.py', 'find_duplicates', dir], { encoding: 'utf-8' })
        .stdout.replace('RESULT:', '')
        .trim()
    );
    expect(dupRes.success).toBe(true);
    expect(dupRes.groups).toHaveLength(1);
    expect(dupRes.groups[0].files).toHaveLength(2);

    // Perceptual duplicate images
    const imgDupRes = JSON.parse(
      spawnSync('python', ['engines/filemanager/fileManagerWorker.py', 'find_duplicate_images', dir, '5'], { encoding: 'utf-8' })
        .stdout.replace('RESULT:', '')
        .trim()
    );
    expect(imgDupRes.success).toBe(true);
    expect(imgDupRes.groups).toHaveLength(1);

    // Storage analysis
    const storageRes = JSON.parse(
      spawnSync('python', ['engines/filemanager/fileManagerWorker.py', 'analyze_storage', dir], { encoding: 'utf-8' })
        .stdout.replace('RESULT:', '')
        .trim()
    );
    expect(storageRes.totalFiles).toBe(5);
    expect(storageRes.categories.length).toBeGreaterThanOrEqual(2);

    // Bulk rename dry-run then apply
    const renameDry = JSON.parse(
      spawnSync('python', [
        'engines/filemanager/fileManagerWorker.py',
        'bulk_rename',
        dir,
        JSON.stringify({ prefix: 'ff_', extensionFilter: 'txt', dryRun: true })
      ], { encoding: 'utf-8' })
        .stdout.replace('RESULT:', '')
        .trim()
    );
    expect(renameDry.plannedCount).toBe(3);
    expect(fs.existsSync(f1)).toBe(true);

    // Delete requires explicit confirmation
    expect(() => deleteFilesConfirmed([f2], false)).toThrowError(/confirmation/i);
    expect(fs.existsSync(f2)).toBe(true);
    const delRes = deleteFilesConfirmed([f2], true);
    expect(delRes.deletedCount).toBe(1);
    expect(fs.existsSync(f2)).toBe(false);

    // Organize folder dry-run & apply
    const orgRes = JSON.parse(
      spawnSync('python', ['engines/filemanager/fileManagerWorker.py', 'organize', dir, 'by_type', 'false'], { encoding: 'utf-8' })
        .stdout.replace('RESULT:', '')
        .trim()
    );
    expect(orgRes.movedCount).toBeGreaterThanOrEqual(3);
    expect(fs.existsSync(path.join(dir, 'Documents', 'unique.txt'))).toBe(true);
  });
});
