import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IConversionEngine, ConversionOptions, ConversionResult, ProgressListener, getEngineWorkerPath } from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

export class ArchiveEngine implements IConversionEngine {
  readonly id = 'archive-studio-engine';
  readonly name = 'Archive Studio Engine';
  readonly category = 'archives';
  readonly supportedInputFormats = ['zip', 'tar', 'gz', 'tar.gz', '7z'];
  readonly supportedOutputFormats = ['zip', 'tar', 'gz', 'extracted-dir'];

  async checkDependencies(): Promise<{ available: boolean; status: 'ready' | 'missing'; version?: string }> {
    return { available: true, status: 'ready', version: 'Python zipfile + tarfile' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    // Any files can be archived to zip or tar
    if (dst === 'zip' || dst === 'tar' || dst === 'gz') return true;

    // Archive can be extracted
    const archiveTypes = ['zip', 'tar', 'gz', '7z'];
    if (archiveTypes.includes(src) && (dst === 'extracted-dir' || dst === 'folder' || dst === 'extract')) return true;

    return false;
  }

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    _options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const src = inputFile.extension.toLowerCase();
    const dst = targetFormat.toLowerCase();
    const outputDir = path.dirname(inputFile.path);
    const baseName = path.basename(inputFile.path, path.extname(inputFile.path));
    const scriptPath = getEngineWorkerPath('engines/archives/archiveWorker.py');

    let action = 'create';
    let expectedOutput = path.join(outputDir, `${baseName}_archive.zip`);
    let args: string[] = [];

    if (dst === 'extracted-dir' || dst === 'extract' || dst === 'folder') {
      action = 'extract';
      expectedOutput = path.join(outputDir, `${baseName}_extracted`);
      args = [action, inputFile.path, expectedOutput];
    } else {
      action = 'create';
      const ext = dst === 'tar' ? 'tar' : 'zip';
      expectedOutput = path.join(outputDir, `${baseName}.${ext}`);
      args = [action, JSON.stringify([inputFile.path]), expectedOutput, ext];
    }

    return new Promise((resolve) => {
      const proc = spawn('python', [scriptPath, ...args]);
      let resultData: { success: boolean; outputPath?: string; outputSize?: number; error?: string } | null = null;
      let stderrText = '';

      proc.stdout.on('data', (chunk) => {
        const text = chunk.toString();
        const lines = text.split('\n');
        for (const line of lines) {
          if (line.startsWith('PROGRESS:')) {
            try {
              const data = JSON.parse(line.replace('PROGRESS:', ''));
              if (onProgress) {
                onProgress(data.progress, data.stage);
              }
            } catch {}
          } else if (line.startsWith('RESULT:')) {
            try {
              resultData = JSON.parse(line.replace('RESULT:', ''));
            } catch {}
          }
        }
      });

      proc.stderr.on('data', (chunk) => {
        stderrText += chunk.toString();
      });

      proc.on('close', (code) => {
        const duration = Date.now() - startTime;
        if (code === 0 && resultData && resultData.success) {
          const finalPath = resultData.outputPath || expectedOutput;
          let finalSize = resultData.outputSize || 0;
          if (!finalSize && fs.existsSync(finalPath)) {
            try {
              finalSize = fs.statSync(finalPath).size;
            } catch {
              finalSize = 0;
            }
          }
          resolve({
            success: true,
            outputPath: finalPath,
            outputSizeBytes: finalSize,
            durationMs: duration
          });
        } else {
          resolve({
            success: false,
            durationMs: duration,
            error: resultData?.error || stderrText || `Archive action failed with exit code ${code}`
          });
        }
      });

      proc.on('error', (err) => {
        resolve({
          success: false,
          durationMs: Date.now() - startTime,
          error: `Failed to spawn archive worker: ${err.message}`
        });
      });
    });
  }

  async getInfo(): Promise<EngineInfo> {
    return {
      id: this.id,
      name: this.name,
      category: this.category,
      supportedInputFormats: [...this.supportedInputFormats],
      supportedOutputFormats: [...this.supportedOutputFormats],
      isAvailable: true,
      dependencyStatus: 'ready'
    };
  }
}
