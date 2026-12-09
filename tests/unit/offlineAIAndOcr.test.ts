import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { OfflineAIEngine } from '../../engines/ai';
import { FileItem } from '../../src/shared/types';

const tempDirs: string[] = [];

function makeDir(prefix = 'ff-v060-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeFileItem(filePath: string, ext: string): FileItem {
  const st = fs.statSync(filePath);
  return {
    id: `f-${Math.random().toString(36).slice(2)}`,
    name: path.basename(filePath),
    path: filePath,
    size: st.size,
    extension: ext,
    lastModified: st.mtimeMs,
    status: 'idle'
  };
}

describe('v0.6.0 Offline AI & OCR Studio', () => {
  afterAll(() => {
    for (const d of tempDirs) {
      try {
        fs.rmSync(d, { recursive: true, force: true });
      } catch {}
    }
  });

  it('probes OCR backends, extracts text to TXT/DOCX, and builds a text-searchable PDF offline', async () => {
    const dir = makeDir();
    const imgPath = path.join(dir, 'ocr_sample.png');
    const txtOut = path.join(dir, 'ocr_out.txt');
    const docxOut = path.join(dir, 'ocr_out.docx');
    const pdfOut = path.join(dir, 'ocr_searchable.pdf');

    spawnSync('python', [
      '-c',
      `from PIL import Image, ImageDraw, ImageFont
img = Image.new('RGB', (900, 220), (255, 255, 255))
draw = ImageDraw.Draw(img)
font = ImageFont.load_default(size=42)
draw.text((40, 80), 'Hello FileForge Offline OCR 2026', fill=(0, 0, 0), font=font)
img.save(r'${imgPath}')`
    ]);

    const probe = spawnSync('python', ['engines/ai/ocrWorker.py', 'probe'], { encoding: 'utf-8' });
    expect(probe.status).toBe(0);
    expect(probe.stdout).toContain('"success": true');

    const extractTxt = spawnSync('python', ['engines/ai/ocrWorker.py', 'extract', imgPath, 'en', txtOut], {
      encoding: 'utf-8'
    });
    expect(extractTxt.status).toBe(0);
    expect(fs.existsSync(txtOut)).toBe(true);
    const extracted = fs.readFileSync(txtOut, 'utf-8');
    expect(extracted.toLowerCase()).toContain('hello');
    expect(extracted.toLowerCase()).toContain('2026');

    const extractDocx = spawnSync('python', ['engines/ai/ocrWorker.py', 'extract', imgPath, 'en', docxOut], {
      encoding: 'utf-8'
    });
    expect(extractDocx.status).toBe(0);
    expect(fs.existsSync(docxOut)).toBe(true);
    expect(fs.statSync(docxOut).size).toBeGreaterThan(1000);

    const searchable = spawnSync('python', ['engines/ai/ocrWorker.py', 'searchable_pdf', imgPath, pdfOut, 'en'], {
      encoding: 'utf-8'
    });
    expect(searchable.status).toBe(0);
    expect(fs.existsSync(pdfOut)).toBe(true);

    const checkPdf = spawnSync('python', [
      '-c',
      `import fitz; d=fitz.open(r'${pdfOut}'); print(d[0].get_text('text'))`
    ], { encoding: 'utf-8' });
    expect(checkPdf.stdout.toLowerCase()).toContain('hello');
  }, 45000);

  it('indexes local PDFs and performs grounded Q&A, summaries, key points, study notes, Q&A generation, and search with page citations', () => {
    const dir = makeDir();
    const pdfPath = path.join(dir, 'study_guide.pdf');
    const indexDir = path.join(dir, 'index');

    spawnSync('python', [
      '-c',
      `import fitz
doc = fitz.open()
p1 = doc.new_page()
p1.insert_text((50, 72), "Chapter 1: Cryptography Basics. AES-256-GCM provides authenticated symmetric encryption with a 96-bit nonce.")
p2 = doc.new_page()
p2.insert_text((50, 72), "Chapter 2: Offline Indexing. BM25 ranks relevant document paragraphs locally using term frequency and inverse document frequency.")
doc.save(r'${pdfPath}')`
    ]);

    const runDoc = (action: string, query = '') => {
      const r = spawnSync('python', ['engines/ai/docAssistantWorker.py', action, pdfPath, query, indexDir], {
        encoding: 'utf-8'
      });
      expect(r.status).toBe(0);
      const resultLine = r.stdout.split(/\r?\n/).find((l) => l.startsWith('RESULT:'));
      expect(resultLine).toBeTruthy();
      return JSON.parse(resultLine!.slice('RESULT:'.length));
    };

    const statusRes = runDoc('index_status');
    expect(statusRes.pageCount).toBe(2);
    expect(statusRes.chunkCount).toBeGreaterThanOrEqual(2);

    const askRes = runDoc('ask', 'How does BM25 rank paragraphs?');
    expect(askRes.citations).toContain(2);
    expect(askRes.answer).toContain('BM25');
    expect(askRes.disclaimer).toContain('verify');

    const sumRes = runDoc('summarize');
    expect(sumRes.answer).toContain('[Page 1]');

    const kpRes = runDoc('key_points');
    expect(kpRes.answer).toContain('1.');

    const notesRes = runDoc('study_notes');
    expect(notesRes.answer).toContain('# Study Notes:');

    const qaRes = runDoc('generate_qa');
    expect(qaRes.answer).toContain('Q1:');

    const searchRes = runDoc('search', 'authenticated symmetric encryption');
    expect(searchRes.matches.length).toBeGreaterThanOrEqual(1);
    expect(searchRes.matches[0].page).toBe(1);
  }, 30000);

  it('probes local Whisper model cache and transcribes audio/video offline to SRT and VTT subtitles', async () => {
    const dir = makeDir();
    const wavPath = path.join(dir, 'sample_audio.wav');
    const mp4Path = path.join(dir, 'sample_video.mp4');

    spawnSync('python', [
      '-c',
      `import wave, struct, math, subprocess, imageio_ffmpeg
with wave.open(r'${wavPath}', 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
    frames = [struct.pack('<h', int(6000 * math.sin(2 * math.pi * 440 * i / 16000))) for i in range(16000)]
    w.writeframes(b''.join(frames))
ff = imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([ff, '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=160x120:d=1', '-i', r'${wavPath}', '-shortest', r'${mp4Path}'], check=True, capture_output=True)`
    ]);

    const aiEngine = new OfflineAIEngine();
    const deps = await aiEngine.checkDependencies();
    expect(deps.available).toBe(true);

    const probe = spawnSync('python', ['engines/ai/transcribeWorker.py', 'probe'], { encoding: 'utf-8' });
    expect(probe.status).toBe(0);
    expect(probe.stdout).toContain('base');

    const srtRes = await aiEngine.convert(makeFileItem(wavPath, 'wav'), 'srt', { outputDir: dir });
    expect(srtRes.error).toBeUndefined();
    expect(srtRes.success).toBe(true);
    expect(fs.existsSync(srtRes.outputPath!)).toBe(true);
    expect(fs.readFileSync(srtRes.outputPath!, 'utf-8')).toContain('-->');

    const vttRes = await aiEngine.convert(makeFileItem(mp4Path, 'mp4'), 'vtt', { outputDir: dir });
    expect(vttRes.error).toBeUndefined();
    expect(vttRes.success).toBe(true);
    expect(fs.existsSync(vttRes.outputPath!)).toBe(true);
    expect(fs.readFileSync(vttRes.outputPath!, 'utf-8')).toContain('WEBVTT');
  }, 60000);
});
