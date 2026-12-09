import { describe, it, expect, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import {
  computePerformanceProfile,
  hashFileChunkedStream,
  TaskWorkerPool
} from '../../src/main/performance/pool';
import { BasePluginEngine, loadExternalPlugins } from '../../engines/sdk';
import { EngineRegistry } from '../../engines/registry';
import { FileItem } from '../../src/shared/types';
import { ConversionOptions, ConversionResult, ProgressListener, resolveOutputPath } from '../../engines/base';

const tempDirs: string[] = [];

function makeTempDir(prefix = 'ff-v070-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

class DemoUppercasePlugin extends BasePluginEngine {
  readonly id = 'demo-uppercase-plugin';
  readonly name = 'Demo Uppercase Plugin';
  readonly supportedInputFormats = ['txt'];
  readonly supportedOutputFormats = ['txt'];

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const start = Date.now();
    const outPath = resolveOutputPath(inputFile.path, '_upper', targetFormat, options);
    const raw = fs.readFileSync(inputFile.path, 'utf-8').toUpperCase();
    fs.writeFileSync(outPath, raw, 'utf-8');
    onProgress?.(100, 'Done');
    return {
      success: true,
      outputPath: outPath,
      outputSizeBytes: Buffer.byteLength(raw),
      durationMs: Date.now() - start
    };
  }
}

describe('v0.7.0 Performance, Streaming & Plugin SDK', () => {
  afterAll(() => {
    for (const d of tempDirs) {
      try {
        fs.rmSync(d, { recursive: true, force: true });
      } catch {}
    }
  });

  it('computes accurate hardware-aware performance profiles (low / balanced / high) with CPU fallback', () => {
    const low = computePerformanceProfile({ performanceMode: 'low', maxConcurrency: 4, preferGpu: true });
    expect(low.effectiveConcurrency).toBe(1);
    expect(low.previewMaxDimension).toBe(640);
    expect(low.tileSizePx).toBe(384);

    const balanced = computePerformanceProfile({ performanceMode: 'balanced', maxConcurrency: 2, preferGpu: false });
    expect(balanced.effectiveConcurrency).toBe(2);
    expect(balanced.previewMaxDimension).toBe(1280);
    expect(balanced.gpuSupported).toBe(false);
    expect(balanced.gpuDetails).toContain('CPU fallback');

    const high = computePerformanceProfile({ performanceMode: 'high', maxConcurrency: 4, preferGpu: true });
    expect(high.effectiveConcurrency).toBe(4);
    expect(high.previewMaxDimension).toBe(2048);
    expect(high.tileSizePx).toBe(768);
  });

  it('enforces bounded worker pool concurrency and supports queued task cancellation', async () => {
    const pool = new TaskWorkerPool(2);
    let active = 0;
    let peakActive = 0;

    const jobs = [1, 2, 3, 4, 5].map((id) =>
      pool.run(async () => {
        active++;
        peakActive = Math.max(peakActive, active);
        await new Promise((r) => setTimeout(r, 40));
        active--;
        return id * 10;
      })
    );

    const results = await Promise.all(jobs);
    expect(results).toEqual([10, 20, 30, 40, 50]);
    expect(peakActive).toBeLessThanOrEqual(2);

    const ctrl = new AbortController();
    ctrl.abort();
    await expect(pool.run(async () => 'never', ctrl.signal)).rejects.toThrow(/cancelled/i);
  });

  it('streams large multi-MB files cleanly with O(1) chunked SHA-256 hashing', async () => {
    const dir = makeTempDir();
    const largePath = path.join(dir, 'stream_10mb.bin');
    const chunk = Buffer.alloc(1024 * 1024, 0xab); // 1 MB buffer repeated 10x
    const fd = fs.openSync(largePath, 'w');
    const directHash = crypto.createHash('sha256');
    for (let i = 0; i < 10; i++) {
      fs.writeSync(fd, chunk);
      directHash.update(chunk);
    }
    fs.closeSync(fd);

    const streamed = await hashFileChunkedStream(largePath, 'sha256', 256 * 1024);
    expect(streamed.bytesRead).toBe(10 * 1024 * 1024);
    expect(streamed.hash).toBe(directHash.digest('hex'));
  });

  it('supports BasePluginEngine SDK and safely loads userData plugin manifests', async () => {
    const userDataDir = makeTempDir('ff-v070-userdata-');
    process.env.FILEFORGE_USER_DATA_DIR = userDataDir;
    const pluginsDir = path.join(userDataDir, 'plugins');
    fs.mkdirSync(pluginsDir, { recursive: true });

    const pyPlugin = path.join(pluginsDir, 'echo_plugin.py');
    fs.writeFileSync(
      pyPlugin,
      `import sys, shutil, json
shutil.copyfile(sys.argv[1], sys.argv[2])
print("RESULT:" + json.dumps({"success": True, "outputPath": sys.argv[2]}))
`,
      'utf-8'
    );

    fs.writeFileSync(
      path.join(pluginsDir, 'echo.json'),
      JSON.stringify({
        id: 'community-echo-plugin',
        name: 'Community Echo Plugin',
        version: '1.0.0',
        author: 'QA',
        description: 'Copies text file',
        supportedInputFormats: ['txt'],
        supportedOutputFormats: ['bak'],
        workerScript: 'echo_plugin.py',
        enabled: true
      })
    );

    // Invalid JSON manifest must not crash loader
    fs.writeFileSync(path.join(pluginsDir, 'broken.json'), '{bad json');

    const registry = EngineRegistry.getInstance();
    if (!registry.get('demo-uppercase-plugin')) {
      registry.register(new DemoUppercasePlugin());
    }

    const descriptors = loadExternalPlugins(registry);
    expect(descriptors.some((d) => d.id === 'community-echo-plugin' && d.source === 'user-plugin')).toBe(true);

    const customEngine = registry.get('demo-uppercase-plugin')!;
    const workDir = makeTempDir();
    const inTxt = path.join(workDir, 'note.txt');
    fs.writeFileSync(inTxt, 'hello sdk', 'utf-8');
    const res = await customEngine.convert(
      { id: '1', name: 'note.txt', path: inTxt, size: 9, extension: 'txt', lastModified: Date.now(), status: 'idle' },
      'txt',
      { outputDir: workDir }
    );
    expect(res.success).toBe(true);
    expect(fs.readFileSync(res.outputPath!, 'utf-8')).toBe('HELLO SDK');
  });
});
