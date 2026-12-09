import os from 'fs';
import fsPromises from 'fs';
import osMod from 'os';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { AppSettings, HardwareProfileInfo, PerformanceMode } from '../../shared/types';

let cachedGpuProbe: { gpuSupported: boolean; gpuDetails: string } | null = null;

export function detectHardwareAcceleration(forceRefresh = false): { gpuSupported: boolean; gpuDetails: string } {
  if (cachedGpuProbe && !forceRefresh) return cachedGpuProbe;
  try {
    const res = spawnSync(
      'python',
      [
        '-c',
        "import json, torch, cv2; cuda=bool(torch.cuda.is_available()); ocl=bool(cv2.ocl.haveOpenCL()); print(json.dumps({'cuda': cuda, 'opencl': ocl}))"
      ],
      { encoding: 'utf-8', timeout: 8000 }
    );
    if (res.status === 0 && res.stdout.trim()) {
      const parsed = JSON.parse(res.stdout.trim()) as { cuda?: boolean; opencl?: boolean };
      if (parsed.cuda) {
        cachedGpuProbe = { gpuSupported: true, gpuDetails: 'CUDA GPU acceleration available' };
      } else if (parsed.opencl) {
        cachedGpuProbe = { gpuSupported: true, gpuDetails: 'OpenCL GPU compute available (CUDA N/A; CPU fallback active for PyTorch)' };
      } else {
        cachedGpuProbe = { gpuSupported: false, gpuDetails: 'CPU execution mode (no CUDA/OpenCL device detected)' };
      }
      return cachedGpuProbe;
    }
  } catch {
    // Safe fallback
  }
  cachedGpuProbe = { gpuSupported: false, gpuDetails: 'CPU fallback mode' };
  return cachedGpuProbe;
}

export function computePerformanceProfile(settings?: Partial<AppSettings>): HardwareProfileInfo {
  const cpus = osMod.cpus();
  const cpuCores = Math.max(1, cpus.length);
  const totalMemoryMB = Math.round(osMod.totalmem() / (1024 * 1024));
  const freeMemoryMB = Math.round(osMod.freemem() / (1024 * 1024));
  const processRssMB = Math.round(process.memoryUsage().rss / (1024 * 1024));

  const recommendedMode: PerformanceMode =
    totalMemoryMB <= 4096 || cpuCores <= 2 ? 'low' : cpuCores >= 8 && totalMemoryMB >= 12288 ? 'high' : 'balanced';

  const activeMode: PerformanceMode = settings?.performanceMode || recommendedMode;

  let modeConcurrency = 2;
  let previewMaxDimension = 1280;
  let tileSizePx = 512;

  if (activeMode === 'low') {
    modeConcurrency = 1;
    previewMaxDimension = 640;
    tileSizePx = 384;
  } else if (activeMode === 'balanced') {
    modeConcurrency = Math.min(2, Math.max(1, Math.floor(cpuCores / 2)));
    previewMaxDimension = 1280;
    tileSizePx = 512;
  } else {
    modeConcurrency = Math.min(4, cpuCores);
    previewMaxDimension = 2048;
    tileSizePx = 768;
  }

  const requestedConcurrency =
    settings?.maxConcurrency && settings.maxConcurrency > 0 ? Math.min(8, Math.floor(settings.maxConcurrency)) : modeConcurrency;
  const effectiveConcurrency = activeMode === 'low' ? 1 : requestedConcurrency;

  const gpu = detectHardwareAcceleration();

  return {
    cpuModel: cpus[0]?.model || 'Standard CPU',
    cpuCores,
    totalMemoryMB,
    freeMemoryMB,
    processRssMB,
    recommendedMode,
    activeMode,
    effectiveConcurrency,
    previewMaxDimension,
    tileSizePx,
    gpuSupported: gpu.gpuSupported && settings?.preferGpu !== false,
    gpuDetails:
      settings?.preferGpu === false
        ? 'CPU fallback forced by user preference'
        : gpu.gpuDetails
  };
}

/**
 * Bounded async worker pool supporting configurable concurrency and AbortSignal cancellation.
 */
export class TaskWorkerPool {
  private maxConcurrency: number;
  private activeCount = 0;
  private waitQueue: Array<() => void> = [];

  constructor(maxConcurrency = 2) {
    this.maxConcurrency = Math.max(1, maxConcurrency);
  }

  public setConcurrency(limit: number): void {
    this.maxConcurrency = Math.max(1, limit);
    this.drain();
  }

  public getStats(): { maxConcurrency: number; activeCount: number; queuedCount: number } {
    return {
      maxConcurrency: this.maxConcurrency,
      activeCount: this.activeCount,
      queuedCount: this.waitQueue.length
    };
  }

  private drain(): void {
    while (this.activeCount < this.maxConcurrency && this.waitQueue.length > 0) {
      const next = this.waitQueue.shift();
      if (next) {
        this.activeCount++;
        next();
      }
    }
  }

  public async run<T>(task: (signal?: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (signal?.aborted) {
      throw new Error('Task cancelled before acquiring worker slot');
    }

    if (this.activeCount < this.maxConcurrency) {
      this.activeCount++;
    } else {
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => {
          const idx = this.waitQueue.indexOf(grant);
          if (idx >= 0) this.waitQueue.splice(idx, 1);
          reject(new Error('Task cancelled while queued in worker pool'));
        };
        const grant = () => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        };
        signal?.addEventListener('abort', onAbort, { once: true });
        this.waitQueue.push(grant);
      });
    }

    try {
      if (signal?.aborted) {
        throw new Error('Task cancelled after acquiring worker slot');
      }
      return await task(signal);
    } finally {
      this.activeCount--;
      this.drain();
    }
  }
}

/**
 * O(1)-memory streaming cryptographic hash for large files.
 */
export async function hashFileChunkedStream(
  filePath: string,
  algorithm: 'sha256' | 'sha512' | 'md5' = 'sha256',
  highWaterMark = 1024 * 1024
): Promise<{ hash: string; bytesRead: number; durationMs: number }> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash(algorithm);
    let bytesRead = 0;
    const stream = fsPromises.createReadStream(filePath, { highWaterMark });
    stream.on('data', (chunk: string | Buffer) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      bytesRead += buf.length;
      hash.update(buf);
    });
    stream.on('end', () => {
      resolve({
        hash: hash.digest('hex'),
        bytesRead,
        durationMs: Math.max(1, Date.now() - start)
      });
    });
    stream.on('error', reject);
  });
}

// Keep unused fs import clean
export const _unusedFsCheck = Boolean(os);
