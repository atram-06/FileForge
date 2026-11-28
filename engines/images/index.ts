import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IConversionEngine, ConversionOptions, ConversionResult, ProgressListener, getEngineWorkerPath } from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

export class ImageEngine implements IConversionEngine {
  readonly id = 'image-studio-engine';
  readonly name = 'Image Studio Engine';
  readonly category = 'images';
  readonly supportedInputFormats = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico', 'pdf'];
  readonly supportedOutputFormats = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico', 'pdf'];

  async checkDependencies(): Promise<{ available: boolean; status: 'ready' | 'missing'; version?: string }> {
    return { available: true, status: 'ready', version: 'Pillow + PyMuPDF' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    // PDF to images
    if (src === 'pdf' && ['png', 'jpg', 'jpeg', 'webp'].includes(dst)) return true;
    // Images to PDF
    if (['png', 'jpg', 'jpeg', 'webp', 'bmp'].includes(src) && dst === 'pdf') return true;
    // Image to image
    const standardImages = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico'];
    if (standardImages.includes(src) && standardImages.includes(dst)) return true;

    return false;
  }

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const src = inputFile.extension.toLowerCase();
    const dst = targetFormat.toLowerCase();
    const outputDir = path.dirname(inputFile.path);
    const baseName = path.basename(inputFile.path, path.extname(inputFile.path));
    const scriptPath = getEngineWorkerPath('engines/images/imageWorker.py');

    let args: string[] = [];
    let expectedOutputPath = '';

    if (src === 'pdf' && ['png', 'jpg', 'jpeg', 'webp'].includes(dst)) {
      // PDF to images folder
      const imagesOutDir = path.join(outputDir, `${baseName}_pages_${dst}`);
      expectedOutputPath = imagesOutDir;
      args = ['pdf_to_images', inputFile.path, imagesOutDir, dst, '150'];
    } else if (dst === 'pdf') {
      // Image to PDF
      expectedOutputPath = path.join(outputDir, `${baseName}_converted.pdf`);
      args = ['images_to_pdf', JSON.stringify([inputFile.path]), expectedOutputPath];
    } else {
      // Standard image format conversion
      expectedOutputPath = path.join(outputDir, `${baseName}_converted.${dst}`);
      const quality = String(options?.quality || 90);
      args = ['convert_image', inputFile.path, expectedOutputPath, dst, quality];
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
            } catch {
              // Ignore progress parse failure
            }
          } else if (line.startsWith('RESULT:')) {
            try {
              resultData = JSON.parse(line.replace('RESULT:', ''));
            } catch {
              // Ignore result parse failure
            }
          }
        }
      });

      proc.stderr.on('data', (chunk) => {
        stderrText += chunk.toString();
      });

      proc.on('close', (code) => {
        const duration = Date.now() - startTime;
        if (code === 0 && resultData && resultData.success) {
          const finalPath = resultData.outputPath || expectedOutputPath;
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
            error: resultData?.error || stderrText || `Image process failed with exit code ${code}`
          });
        }
      });

      proc.on('error', (err) => {
        resolve({
          success: false,
          durationMs: Date.now() - startTime,
          error: `Failed to spawn Python image process: ${err.message}`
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
