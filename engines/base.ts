import path from 'path';
import fs from 'fs';
import { ChildProcess, spawn, spawnSync } from 'child_process';
import { EngineInfo, FileItem } from '../src/shared/types';

let cachedPythonExe: string | null = null;

/**
 * Resolves the platform-appropriate Python 3 executable (`python` on Windows,
 * `python3` or `python` on macOS and Linux, or `FILEFORGE_PYTHON` override).
 */
export function getPythonExecutable(platform = process.platform): string {
  const override = process.env.FILEFORGE_PYTHON?.trim();
  if (override) return override;
  if (cachedPythonExe && platform === process.platform) return cachedPythonExe;

  const candidates = platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
  if (platform === process.platform) {
    for (const cmd of candidates) {
      try {
        const res = spawnSync(cmd, ['--version'], { stdio: 'ignore', timeout: 3000 });
        if (res.status === 0) {
          cachedPythonExe = cmd;
          return cmd;
        }
      } catch {}
    }
  }
  return candidates[0];
}

export function getEngineWorkerPath(subpath: string): string {
  const fromCwd = path.resolve(process.cwd(), subpath);
  if (fs.existsSync(fromCwd)) return fromCwd;
  const resPath = (process as { resourcesPath?: string }).resourcesPath;
  if (resPath) {
    const fromResources = path.resolve(resPath, subpath);
    if (fs.existsSync(fromResources)) return fromResources;
  }
  const fromDir = path.resolve(__dirname, '../../', subpath);
  if (fs.existsSync(fromDir)) return fromDir;
  return fromCwd;
}

export interface ConversionOptions {
  quality?: number;
  targetSizeKB?: number;
  preserveMetadata?: boolean;
  pageRange?: string;
  outputDir?: string;
  outputFileName?: string;
  overwriteMode?: 'rename' | 'overwrite';
  abortSignal?: AbortSignal;
  onProcessSpawn?: (proc: ChildProcess) => void;
  [key: string]: unknown;
}

export interface ConversionResult {
  success: boolean;
  outputPath?: string;
  outputFiles?: string[];
  outputSizeBytes?: number;
  durationMs: number;
  cancelled?: boolean;
  error?: string;
}

export type ProgressListener = (progress: number, stage: string) => void;

export interface IConversionEngine {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly supportedInputFormats: readonly string[];
  readonly supportedOutputFormats: readonly string[];

  checkDependencies(): Promise<{
    available: boolean;
    status: 'ready' | 'missing' | 'optional_missing';
    message?: string;
    version?: string;
  }>;

  canConvert(sourceFormat: string, targetFormat: string): boolean;

  convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult>;

  getInfo(): Promise<EngineInfo>;
}

/**
 * Resolves a safe, non-destructive output file or directory path.
 * Never overwrites existing files unless overwriteMode === 'overwrite'.
 */
export function resolveOutputPath(
  inputPath: string,
  defaultSuffix: string,
  ext: string,
  options?: ConversionOptions
): string {
  const outputDir =
    options?.outputDir && typeof options.outputDir === 'string' && options.outputDir.trim()
      ? path.resolve(options.outputDir.trim())
      : path.dirname(inputPath);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const rawBase = path.basename(inputPath, path.extname(inputPath));
  const customName =
    options?.outputFileName && typeof options.outputFileName === 'string' && options.outputFileName.trim()
      ? path.basename(options.outputFileName.trim()).replace(/[<>:"/\\|?*\0]/g, '_')
      : '';

  const cleanExt = ext ? (ext.startsWith('.') ? ext : `.${ext}`) : '';
  let fileName: string;
  if (customName) {
    fileName = cleanExt && !customName.toLowerCase().endsWith(cleanExt.toLowerCase()) ? `${customName}${cleanExt}` : customName;
  } else {
    fileName = `${rawBase}${defaultSuffix}${cleanExt}`;
  }

  let candidate = path.join(outputDir, fileName);
  if (options?.overwriteMode !== 'overwrite' && fs.existsSync(candidate)) {
    const stem = cleanExt ? fileName.slice(0, -cleanExt.length) : fileName;
    let counter = 1;
    while (fs.existsSync(candidate)) {
      candidate = path.join(outputDir, `${stem}_${counter}${cleanExt}`);
      counter++;
    }
  }
  return candidate;
}

/**
 * Shared Python worker runner with streaming progress, result parsing, and real cancellation support.
 */
export function runPythonWorker(
  scriptSubpath: string,
  args: string[],
  startTime: number,
  fallbackOutputPath: string,
  options?: ConversionOptions,
  onProgress?: ProgressListener
): Promise<ConversionResult> {
  const scriptPath = getEngineWorkerPath(scriptSubpath);

  return new Promise((resolve) => {
    if (options?.abortSignal?.aborted) {
      resolve({
        success: false,
        cancelled: true,
        durationMs: Date.now() - startTime,
        error: 'Cancelled by user'
      });
      return;
    }

    const proc = spawn(getPythonExecutable(), [scriptPath, ...args], { windowsHide: true });
    options?.onProcessSpawn?.(proc);

    let resultData: {
      success: boolean;
      outputPath?: string;
      outputFiles?: string[];
      outputSize?: number;
      error?: string;
    } | null = null;
    let stderrText = '';
    let stdoutBuffer = '';
    let wasCancelled = false;

    const onAbort = () => {
      wasCancelled = true;
      try {
        if (process.platform === 'win32' && proc.pid) {
          spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true });
        } else {
          proc.kill('SIGKILL');
        }
      } catch {
        // Ignore kill error
      }
    };

    options?.abortSignal?.addEventListener('abort', onAbort, { once: true });

    proc.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split('\n');
      stdoutBuffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('PROGRESS:')) {
          try {
            const data = JSON.parse(trimmed.replace('PROGRESS:', ''));
            onProgress?.(Number(data.progress || 0), String(data.stage || 'Processing...'));
          } catch {
            // Ignore malformed progress line
          }
        } else if (trimmed.startsWith('RESULT:')) {
          try {
            resultData = JSON.parse(trimmed.replace('RESULT:', ''));
          } catch {
            // Ignore malformed result line
          }
        }
      }
    });

    proc.stderr.on('data', (chunk) => {
      stderrText += chunk.toString();
    });

    proc.on('close', (code) => {
      options?.abortSignal?.removeEventListener('abort', onAbort);

      if (stdoutBuffer.trim().startsWith('RESULT:')) {
        try {
          resultData = JSON.parse(stdoutBuffer.trim().replace('RESULT:', ''));
        } catch {
          // Ignore
        }
      }

      const duration = Date.now() - startTime;
      if (wasCancelled || options?.abortSignal?.aborted) {
        resolve({
          success: false,
          cancelled: true,
          durationMs: duration,
          error: 'Cancelled by user'
        });
        return;
      }

      if (code === 0 && resultData && resultData.success) {
        const finalPath = resultData.outputPath || fallbackOutputPath;
        let finalSize = resultData.outputSize || 0;
        if (!finalSize && finalPath && fs.existsSync(finalPath)) {
          try {
            const st = fs.statSync(finalPath);
            if (st.isFile()) finalSize = st.size;
          } catch {
            finalSize = 0;
          }
        }
        resolve({
          success: true,
          outputPath: finalPath,
          outputFiles: resultData.outputFiles,
          outputSizeBytes: finalSize,
          durationMs: duration
        });
      } else {
        resolve({
          success: false,
          durationMs: duration,
          error: resultData?.error || stderrText.trim() || `Process failed with exit code ${code}`
        });
      }
    });

    proc.on('error', (err) => {
      options?.abortSignal?.removeEventListener('abort', onAbort);
      resolve({
        success: false,
        durationMs: Date.now() - startTime,
        error: `Failed to spawn Python worker: ${err.message}`
      });
    });
  });
}

/**
 * Probes local Python runtime and required module imports.
 */
export function probePythonModules(
  modules: string[],
  label: string
): Promise<{ available: boolean; status: 'ready' | 'missing' | 'optional_missing'; message?: string; version?: string }> {
  return new Promise((resolve) => {
    const checkCode = `import sys, importlib.util; missing=[m for m in ${JSON.stringify(modules)} if importlib.util.find_spec(m) is None]; print(sys.version.split()[0] + '|' + ','.join(missing))`;
    const proc = spawn(getPythonExecutable(), ['-c', checkCode], { windowsHide: true });
    let out = '';
    let err = '';
    proc.stdout.on('data', (c) => {
      out += c.toString();
    });
    proc.stderr.on('data', (c) => {
      err += c.toString();
    });
    proc.on('close', (code) => {
      if (code !== 0) {
        resolve({ available: false, status: 'missing', message: err.trim() || 'Python not found' });
        return;
      }
      const [pyVer, missingRaw] = out.trim().split('|');
      const missing = missingRaw ? missingRaw.split(',').filter(Boolean) : [];
      if (missing.length > 0) {
        resolve({
          available: false,
          status: 'missing',
          version: `Python ${pyVer}`,
          message: `Missing Python module(s): ${missing.join(', ')}`
        });
      } else {
        resolve({
          available: true,
          status: 'ready',
          version: `${label} (Python ${pyVer})`
        });
      }
    });
    proc.on('error', (e) => {
      resolve({ available: false, status: 'missing', message: `Python unavailable: ${e.message}` });
    });
  });
}
