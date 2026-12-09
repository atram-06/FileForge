import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { ImageEnhanceEngine } from '../../engines/enhance';
import { listAIModels, importLocalAIModel, deleteAIModel } from '../../src/main/models/manager';
import { FileItem } from '../../src/shared/types';

const tempDirs: string[] = [];

function makeDir(prefix = 'ff-enh-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeFileItem(filePath: string, ext: string): FileItem {
  const stat = fs.statSync(filePath);
  return {
    id: `enh_${Date.now()}`,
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

describe('v0.3.4 Offline Image Enhancement Studio', () => {
  it('checks real OpenCV/NumPy/Pillow dependencies and hardware capabilities', async () => {
    const engine = new ImageEnhanceEngine();
    const deps = await engine.checkDependencies();
    expect(deps.available).toBe(true);
    expect(deps.status).toBe('ready');
    expect(engine.canConvert('png', 'enhance')).toBe(true);
    expect(engine.canConvert('jpg', 'webp')).toBe(true);

    const hw = spawnSync('python', ['engines/enhance/enhanceWorker.py', 'hardware'], { encoding: 'utf-8' });
    expect(hw.status).toBe(0);
    expect(hw.stdout).toContain('"cpuCores"');
  }, 15000);

  it('executes basic enhancement, auto-enhance, 2x/4x upscaling, background transparency, and preview generation offline', async () => {
    const dir = makeDir();
    const imgPath = path.join(dir, 'portrait.png');
    spawnSync('python', [
      '-c',
      `import cv2, numpy as np
img = np.zeros((120, 160, 3), dtype=np.uint8)
img[:, :] = (40, 60, 80)
cv2.circle(img, (80, 60), 30, (200, 180, 140), -1)
cv2.imwrite(r'${imgPath}', img)`
    ]);

    // Preview generation
    const prevProc = spawnSync(
      'python',
      [
        'engines/enhance/enhanceWorker.py',
        'preview',
        imgPath,
        JSON.stringify({ brightness: 15, contrast: 20, upscale: 2, autoEnhance: true, outputFormat: 'png' })
      ],
      { encoding: 'utf-8' }
    );
    expect(prevProc.status).toBe(0);
    expect(prevProc.stdout).toContain('"originalWidth": 160');
    expect(prevProc.stdout).toContain('"enhancedWidth": 320');
    expect(prevProc.stdout).toContain('data:image/png;base64,');

    const engine = new ImageEnhanceEngine();

    // Basic + AI restoration + 2x upscale
    const enh2x = await engine.convert(makeFileItem(imgPath, 'png'), 'enhance', {
      outputDir: dir,
      outputFormat: 'png',
      brightness: 10,
      contrast: 15,
      saturation: 12,
      sharpness: 30,
      exposure: 0.2,
      gamma: 1.1,
      highlights: -10,
      shadows: 20,
      temperature: 15,
      colorCorrection: true,
      autoEnhance: true,
      noiseReduction: 20,
      blurReduction: 15,
      upscale: 2,
      lowResEnhance: true,
      faceRestore: true,
      lowLightEnhance: true
    });
    expect(enh2x.success).toBe(true);
    expect(fs.existsSync(enh2x.outputPath!)).toBe(true);

    // Check output resolution is 320x240
    const dimCheck = spawnSync('python', [
      '-c',
      `from PIL import Image; im=Image.open(r'${enh2x.outputPath!}'); print(f'{im.width}x{im.height}')`
    ], { encoding: 'utf-8' });
    expect(dimCheck.stdout.trim()).toBe('320x240');

    // Transparent background removal produces RGBA PNG
    const bgRem = await engine.convert(makeFileItem(imgPath, 'png'), 'png', {
      outputDir: dir,
      backgroundMode: 'transparent'
    });
    expect(bgRem.success).toBe(true);
    const modeCheck = spawnSync('python', [
      '-c',
      `from PIL import Image; im=Image.open(r'${bgRem.outputPath!}'); print(im.mode)`
    ], { encoding: 'utf-8' });
    expect(modeCheck.stdout.trim()).toBe('RGBA');
  }, 25000);

  it('processes large images using overlapping tile-based processing', async () => {
    const dir = makeDir();
    const bigImgPath = path.join(dir, 'large_panorama.jpg');
    spawnSync('python', [
      '-c',
      `import cv2, numpy as np
img = np.full((1900, 2100, 3), (90, 110, 130), dtype=np.uint8)
cv2.rectangle(img, (200, 200), (1900, 1700), (200, 150, 100), 10)
cv2.imwrite(r'${bigImgPath}', img)`
    ]);

    const engine = new ImageEnhanceEngine();
    const res = await engine.convert(makeFileItem(bigImgPath, 'jpg'), 'jpg', {
      outputDir: dir,
      tileSize: 1024,
      contrast: 15,
      sharpness: 25,
      quality: 85
    });
    expect(res.success).toBe(true);
    const dimCheck = spawnSync('python', [
      '-c',
      `from PIL import Image; im=Image.open(r'${res.outputPath!}'); print(f'{im.width}x{im.height}')`
    ], { encoding: 'utf-8' });
    expect(dimCheck.stdout.trim()).toBe('2100x1900');
  }, 25000);

  it('truthfully tracks AI model installation status and handles local ONNX import/delete safely', () => {
    const userDataDir = makeDir('ff-models-userdata-');
    const srcDir = makeDir('ff-models-src-');

    // Initially no models installed
    const initial = listAIModels(userDataDir);
    expect(initial.models.every((m) => m.installed === false)).toBe(true);
    expect(initial.totalStorageBytes).toBe(0);

    // Reject non-ONNX files
    const badModel = path.join(srcDir, 'fake.txt');
    fs.writeFileSync(badModel, 'not onnx');
    expect(() => importLocalAIModel(badModel, 'realesrgan-x2', userDataDir)).toThrowError(/\.onnx/);

    // Import valid local .onnx file
    const onnxPath = path.join(srcDir, 'my_esrgan.onnx');
    fs.writeFileSync(onnxPath, Buffer.alloc(1024, 1));
    const imported = importLocalAIModel(onnxPath, 'realesrgan-x2', userDataDir);
    expect(imported.installed).toBe(true);
    expect(imported.sha256Verified).toBe(true);
    expect(imported.installedSizeBytes).toBe(1024);

    const afterImport = listAIModels(userDataDir);
    expect(afterImport.totalStorageBytes).toBe(1024);

    // Delete model
    expect(deleteAIModel('realesrgan-x2', userDataDir)).toBe(true);
    const afterDelete = listAIModels(userDataDir);
    expect(afterDelete.totalStorageBytes).toBe(0);
    expect(afterDelete.models.find((m) => m.id === 'realesrgan-x2')?.installed).toBe(false);
  });
});
