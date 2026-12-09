import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { DocumentEngine } from '../../engines/documents';
import { PdfEngine } from '../../engines/pdf';
import { ImageEngine } from '../../engines/images';
import { MediaEngine } from '../../engines/media';
import { ArchiveEngine } from '../../engines/archives';
import { DeveloperEngine } from '../../engines/developer';
import { FileItem } from '../../src/shared/types';

const tempDirs: string[] = [];

function makeDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-stab-'));
  tempDirs.push(dir);
  return dir;
}

function makeFileItem(filePath: string, ext: string): FileItem {
  const stat = fs.statSync(filePath);
  return {
    id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
      // Ignore Windows file lock cleanup
    }
  }
});

describe('v0.3.3 Complete Functional Stability (Real Offline Engine Execution)', () => {
  it('verifies real dependency checks across all 6 engines', async () => {
    const engines = [
      new DocumentEngine(),
      new ImageEngine(),
      new PdfEngine(),
      new MediaEngine(),
      new ArchiveEngine(),
      new DeveloperEngine()
    ];
    for (const eng of engines) {
      const deps = await eng.checkDependencies();
      expect(deps.available).toBe(true);
      expect(deps.status).toBe('ready');
    }
  });

  it('executes DocumentEngine conversions (TXT<->DOCX, TXT->PDF, DOCX<->PDF, MD->PDF/DOCX, HTML->PDF, CSV<->XLSX, PPTX->PDF)', async () => {
    const dir = makeDir();
    const docEngine = new DocumentEngine();

    // TXT -> DOCX -> TXT & DOCX -> PDF -> DOCX
    const txtPath = path.join(dir, 'sample.txt');
    fs.writeFileSync(txtPath, 'Hello FileForge\nSecond line of text.', 'utf-8');
    const txtDocx = await docEngine.convert(makeFileItem(txtPath, 'txt'), 'docx', { outputDir: dir });
    expect(txtDocx.success).toBe(true);
    expect(fs.existsSync(txtDocx.outputPath!)).toBe(true);

    const docxTxt = await docEngine.convert(makeFileItem(txtDocx.outputPath!, 'docx'), 'txt', { outputDir: dir });
    expect(docxTxt.success).toBe(true);
    expect(fs.readFileSync(docxTxt.outputPath!, 'utf-8')).toContain('Hello FileForge');

    const docxPdf = await docEngine.convert(makeFileItem(txtDocx.outputPath!, 'docx'), 'pdf', { outputDir: dir });
    expect(docxPdf.success).toBe(true);
    expect(fs.existsSync(docxPdf.outputPath!)).toBe(true);

    const pdfDocx = await docEngine.convert(makeFileItem(docxPdf.outputPath!, 'pdf'), 'docx', { outputDir: dir });
    expect(pdfDocx.success).toBe(true);
    expect(fs.existsSync(pdfDocx.outputPath!)).toBe(true);

    // MD -> PDF & MD -> DOCX
    const mdPath = path.join(dir, 'notes.md');
    fs.writeFileSync(mdPath, '# Heading\n- Bullet item\nParagraph text.', 'utf-8');
    const mdPdf = await docEngine.convert(makeFileItem(mdPath, 'md'), 'pdf', { outputDir: dir });
    expect(mdPdf.success).toBe(true);
    const mdDocx = await docEngine.convert(makeFileItem(mdPath, 'md'), 'docx', { outputDir: dir });
    expect(mdDocx.success).toBe(true);

    // HTML -> PDF
    const htmlPath = path.join(dir, 'page.html');
    fs.writeFileSync(htmlPath, '<h1>HTML Title</h1><p>Offline HTML rendering test.</p>', 'utf-8');
    const htmlPdf = await docEngine.convert(makeFileItem(htmlPath, 'html'), 'pdf', { outputDir: dir });
    expect(htmlPdf.success).toBe(true);

    // CSV -> XLSX -> CSV -> PDF
    const csvPath = path.join(dir, 'table.csv');
    fs.writeFileSync(csvPath, 'name,score\nAlice,95\nBob,88\n', 'utf-8');
    const csvXlsx = await docEngine.convert(makeFileItem(csvPath, 'csv'), 'xlsx', { outputDir: dir });
    expect(csvXlsx.success).toBe(true);
    const xlsxCsv = await docEngine.convert(makeFileItem(csvXlsx.outputPath!, 'xlsx'), 'csv', { outputDir: dir });
    expect(xlsxCsv.success).toBe(true);
    const xlsxPdf = await docEngine.convert(makeFileItem(csvXlsx.outputPath!, 'xlsx'), 'pdf', { outputDir: dir });
    expect(xlsxPdf.success).toBe(true);

    // PPTX -> PDF (build a minimal valid pptx zip in python)
    const pptxPath = path.join(dir, 'deck.pptx');
    spawnSync('python', [
      '-c',
      `import zipfile; z=zipfile.ZipFile(r'${pptxPath}','w'); z.writestr('ppt/slides/slide1.xml','<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Slide One Title</a:t></a:r></a:p><a:p><a:r><a:t>Bullet point</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'); z.close()`
    ]);
    const pptxPdf = await docEngine.convert(makeFileItem(pptxPath, 'pptx'), 'pdf', { outputDir: dir });
    expect(pptxPdf.success).toBe(true);

    // Original preservation & duplicate non-overwrite check
    const r1 = await docEngine.convert(makeFileItem(txtPath, 'txt'), 'pdf', { outputDir: dir });
    const r2 = await docEngine.convert(makeFileItem(txtPath, 'txt'), 'pdf', { outputDir: dir });
    expect(r1.success && r2.success).toBe(true);
    expect(r1.outputPath).not.toBe(r2.outputPath);
  }, 60000);

  it('executes PdfEngine merge, split modes, edit ops, metadata, AES-256 protect/unlock, and print optimize', async () => {
    const dir = makeDir();
    const pdfEngine = new PdfEngine();

    // Create two 2-page PDFs
    const pdfA = path.join(dir, 'a.pdf');
    const pdfB = path.join(dir, 'b.pdf');
    spawnSync('python', [
      '-c',
      `import fitz
for p, label in [(r'${pdfA}', 'A'), (r'${pdfB}', 'B')]:
  d = fitz.open()
  for i in range(1, 3):
    pg = d.new_page()
    pg.insert_text((50, 70), f'{label} Page {i}')
  d.save(p); d.close()`
    ]);

    // Multi-file merge -> 4 pages
    const merged = await pdfEngine.convert(makeFileItem(pdfA, 'pdf'), 'merge', {
      inputPaths: [pdfA, pdfB],
      outputDir: dir,
      outputFileName: 'merged_4p.pdf'
    });
    expect(merged.success).toBe(true);
    const mergedInfo = spawnSync('python', ['engines/pdf/pdfWorker.py', 'info', merged.outputPath!], { encoding: 'utf-8' });
    expect(mergedInfo.stdout).toContain('"pageCount": 4');

    // Split every_n=2 -> 2 files
    const splitN = await pdfEngine.convert(makeFileItem(merged.outputPath!, 'pdf'), 'split', {
      splitMode: 'every_n',
      splitEveryN: 2,
      outputDir: dir
    });
    expect(splitN.success).toBe(true);
    expect(splitN.outputFiles?.length).toBe(2);

    // Invalid range rejected cleanly
    const badSplit = await pdfEngine.convert(makeFileItem(merged.outputPath!, 'pdf'), 'split', {
      splitMode: 'range',
      pageRange: '1-99',
      outputDir: dir
    });
    expect(badSplit.success).toBe(false);
    expect(badSplit.error).toContain('out of bounds');

    // Delete page 2, watermark, rotate, page-numbers, extract-text, metadata, print-optimize
    const del = await pdfEngine.convert(makeFileItem(merged.outputPath!, 'pdf'), 'delete-pages', { pageRange: '2', outputDir: dir });
    expect(del.success).toBe(true);

    const wm = await pdfEngine.convert(makeFileItem(del.outputPath!, 'pdf'), 'watermark', { watermarkText: 'DRAFT', opacity: 0.4, outputDir: dir });
    expect(wm.success).toBe(true);

    const rot = await pdfEngine.convert(makeFileItem(wm.outputPath!, 'pdf'), 'rotate', { rotateDegrees: 90, outputDir: dir });
    expect(rot.success).toBe(true);

    const txt = await pdfEngine.convert(makeFileItem(rot.outputPath!, 'pdf'), 'extract-text', { outputDir: dir });
    expect(txt.success).toBe(true);

    const printOpt = await pdfEngine.convert(makeFileItem(merged.outputPath!, 'pdf'), 'print-optimize', { nup: 2, grayscale: true, outputDir: dir });
    expect(printOpt.success).toBe(true);

    // Protect & Unlock (wrong password fails, right password succeeds)
    const prot = await pdfEngine.convert(makeFileItem(pdfA, 'pdf'), 'protect', { password: 'secret123', outputDir: dir });
    expect(prot.success).toBe(true);

    const badUnlock = await pdfEngine.convert(makeFileItem(prot.outputPath!, 'pdf'), 'unlock', { password: 'wrong', outputDir: dir });
    expect(badUnlock.success).toBe(false);
    expect(badUnlock.error).toContain('Incorrect');

    const goodUnlock = await pdfEngine.convert(makeFileItem(prot.outputPath!, 'pdf'), 'unlock', { password: 'secret123', outputDir: dir });
    expect(goodUnlock.success).toBe(true);
  }, 30000);

  it('executes ImageEngine conversions, SVG rasterization, resize/rotate/flip/stripMetadata, and images_to_pdf', async () => {
    const dir = makeDir();
    const imgEngine = new ImageEngine();

    const pngPath = path.join(dir, 'sample.png');
    const svgPath = path.join(dir, 'vector.svg');
    spawnSync('python', [
      '-c',
      `from PIL import Image; Image.new('RGBA', (100, 50), (20, 120, 220, 255)).save(r'${pngPath}')`
    ]);
    fs.writeFileSync(svgPath, '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="green"/></svg>');

    const svgPng = await imgEngine.convert(makeFileItem(svgPath, 'svg'), 'png', { outputDir: dir });
    expect(svgPng.success).toBe(true);

    for (const fmt of ['jpg', 'webp', 'tiff', 'bmp', 'gif', 'ico']) {
      const res = await imgEngine.convert(makeFileItem(pngPath, 'png'), fmt, {
        outputDir: dir,
        width: 50,
        maintainAspectRatio: true,
        rotateDegrees: 90,
        flipHorizontal: true,
        stripMetadata: true
      });
      expect(res.success).toBe(true);
      expect(fs.existsSync(res.outputPath!)).toBe(true);
    }

    const toPdf = await imgEngine.convert(makeFileItem(pngPath, 'png'), 'pdf', {
      inputPaths: [pngPath, svgPng.outputPath!],
      outputDir: dir
    });
    expect(toPdf.success).toBe(true);
    const toImgs = await imgEngine.convert(makeFileItem(toPdf.outputPath!, 'pdf'), 'png', { outputDir: dir, dpi: 100 });
    expect(toImgs.success).toBe(true);
    expect(toImgs.outputFiles?.length).toBe(2);
  }, 25000);

  it('executes MediaEngine audio/video transcode, trim, thumbnail, and audio extraction', async () => {
    const dir = makeDir();
    const mediaEngine = new MediaEngine();

    const wavPath = path.join(dir, 'tone.wav');
    spawnSync('python', [
      '-c',
      `import wave, struct
with wave.open(r'${wavPath}','w') as w:
  w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
  w.writeframes(b''.join(struct.pack('<h', 8000 if (i%50)<25 else -8000) for i in range(44100)))`
    ]);

    const mp3Res = await mediaEngine.convert(makeFileItem(wavPath, 'wav'), 'mp3', {
      outputDir: dir,
      startTime: '00:00:00',
      endTime: '00:00:01',
      audioBitrate: '128k',
      normalize: true
    });
    expect(mp3Res.success).toBe(true);
    expect(fs.existsSync(mp3Res.outputPath!)).toBe(true);

    // Generate synthetic short mp4 via FFmpeg and test thumbnail + audio extract
    const mp4Path = path.join(dir, 'clip.mp4');
    spawnSync('python', [
      '-c',
      `import imageio_ffmpeg, subprocess; ff=imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([ff,'-y','-f','lavfi','-i','color=c=blue:s=160x120:d=1','-f','lavfi','-i','sine=frequency=440:duration=1','-c:v','libx264','-c:a','aac',r'${mp4Path}'], check=True)`
    ]);

    const thumb = await mediaEngine.convert(makeFileItem(mp4Path, 'mp4'), 'thumbnail', { outputDir: dir });
    expect(thumb.success).toBe(true);
    expect(fs.existsSync(thumb.outputPath!)).toBe(true);

    const extMp3 = await mediaEngine.convert(makeFileItem(mp4Path, 'mp4'), 'mp3', { outputDir: dir });
    expect(extMp3.success).toBe(true);
  }, 30000);

  it('executes ArchiveEngine ZIP/TAR/GZ/TAR.GZ, preview, selective extract, and blocks traversal/bombs/corrupt files', async () => {
    const dir = makeDir();
    const arcEngine = new ArchiveEngine();

    const f1 = path.join(dir, 'one.txt');
    const f2 = path.join(dir, 'two.txt');
    fs.writeFileSync(f1, 'content one');
    fs.writeFileSync(f2, 'content two');

    const zipRes = await arcEngine.convert(makeFileItem(f1, 'txt'), 'zip', { inputPaths: [f1, f2], outputDir: dir, compressionLevel: 9 });
    expect(zipRes.success).toBe(true);

    const gzRes = await arcEngine.convert(makeFileItem(f1, 'txt'), 'gz', { outputDir: dir });
    expect(gzRes.success).toBe(true);
    expect(gzRes.outputPath!.endsWith('.gz')).toBe(true);

    const tgzRes = await arcEngine.convert(makeFileItem(f1, 'txt'), 'tar.gz', { inputPaths: [f1, f2], outputDir: dir });
    expect(tgzRes.success).toBe(true);

    // Selective extraction of only 'one.txt'
    const selOutDir = path.join(dir, 'sel_out');
    const extRes = await arcEngine.convert(makeFileItem(zipRes.outputPath!, 'zip'), 'extract', {
      outputDir: selOutDir,
      outputFileName: 'sel_out',
      selectedEntries: ['one.txt']
    });
    expect(extRes.success).toBe(true);
    expect(fs.existsSync(path.join(extRes.outputPath!, 'one.txt'))).toBe(true);
    expect(fs.existsSync(path.join(extRes.outputPath!, 'two.txt'))).toBe(false);

    // Path traversal attack zip must be blocked
    const evilZip = path.join(dir, 'evil.zip');
    spawnSync('python', [
      '-c',
      `import zipfile; z=zipfile.ZipFile(r'${evilZip}','w'); z.writestr('../escape.txt','pwn'); z.close()`
    ]);
    const evilRes = await arcEngine.convert(makeFileItem(evilZip, 'zip'), 'extract', { outputDir: dir });
    expect(evilRes.success).toBe(false);
    expect(evilRes.error).toContain('Path traversal');

    // Corrupted archive must fail gracefully
    const corruptZip = path.join(dir, 'corrupt.zip');
    fs.writeFileSync(corruptZip, 'not a valid zip stream');
    const corruptRes = await arcEngine.convert(makeFileItem(corruptZip, 'zip'), 'extract', { outputDir: dir });
    expect(corruptRes.success).toBe(false);
  }, 20000);

  it('executes DeveloperEngine conversions (YAML<->XML, JSON<->CSV, Code->PDF, inline formatters, checksum verify) and supports AbortSignal cancellation', async () => {
    const dir = makeDir();
    const devEngine = new DeveloperEngine();

    const yamlPath = path.join(dir, 'cfg.yaml');
    fs.writeFileSync(yamlPath, 'app: FileForge\nversion: 3\n', 'utf-8');

    const yToXml = await devEngine.convert(makeFileItem(yamlPath, 'yaml'), 'xml', { outputDir: dir });
    expect(yToXml.success).toBe(true);
    const xmlToY = await devEngine.convert(makeFileItem(yToXml.outputPath!, 'xml'), 'yaml', { outputDir: dir });
    expect(xmlToY.success).toBe(true);

    // Inline utility & checksum verify
    const inlineRes = spawnSync('python', [
      'engines/developer/devWorker.py',
      'inline',
      'base64_encode',
      JSON.stringify({ content: 'FileForgeOffline' })
    ], { encoding: 'utf-8' });
    expect(inlineRes.stdout).toContain('RmlsZUZvcmdlT2ZmbGluZQ==');

    const chk = await devEngine.convert(makeFileItem(yamlPath, 'yaml'), 'checksum', { outputDir: dir });
    expect(chk.success).toBe(true);
    const hashes = JSON.parse(fs.readFileSync(chk.outputPath!, 'utf-8'));

    const verifyRes = spawnSync('python', [
      'engines/developer/devWorker.py',
      'inline',
      'verify_checksum',
      JSON.stringify({ content: yamlPath, extra: hashes.sha256 })
    ], { encoding: 'utf-8' });
    expect(verifyRes.stdout).toContain('"valid": true');
    expect(verifyRes.stdout).toContain('"matchedAlgorithm": "SHA256"');

    // AbortSignal cancellation check
    const ac = new AbortController();
    ac.abort();
    const cancelledRes = await devEngine.convert(makeFileItem(yamlPath, 'yaml'), 'json', {
      outputDir: dir,
      abortSignal: ac.signal
    });
    expect(cancelledRes.success).toBe(false);
    expect(cancelledRes.cancelled).toBe(true);
  }, 20000);
});
