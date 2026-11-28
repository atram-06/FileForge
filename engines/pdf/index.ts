import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IConversionEngine, ConversionOptions, ConversionResult, ProgressListener, getEngineWorkerPath } from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

export class PdfEngine implements IConversionEngine {
  readonly id = 'pdf-studio-engine';
  readonly name = 'PDF Studio Engine';
  readonly category = 'pdf-tools';
  readonly supportedInputFormats = ['pdf', 'csv', 'xlsx'];
  readonly supportedOutputFormats = [
    'merged-pdf',
    'split-pdf',
    'compressed-pdf',
    'watermarked-pdf',
    'numbered-pdf',
    'rotated-pdf',
    'print-optimized-pdf',
    'extracted-images',
    'extracted-tables',
    'pdf',
    'xlsx',
    'csv'
  ];

  async checkDependencies(): Promise<{ available: boolean; status: 'ready' | 'missing'; version?: string }> {
    return { available: true, status: 'ready', version: 'PyMuPDF + pandas + openpyxl' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (src === 'pdf') {
      const validActions = [
        'merged-pdf',
        'merge',
        'split-pdf',
        'split',
        'compressed-pdf',
        'compress',
        'watermarked-pdf',
        'watermark',
        'numbered-pdf',
        'page-numbers',
        'rotated-pdf',
        'rotate',
        'print-optimized-pdf',
        'print-optimize',
        'extracted-images',
        'extracted-tables',
        'xlsx',
        'csv'
      ];
      if (validActions.includes(dst)) return true;
    }

    if ((src === 'xlsx' || src === 'csv') && dst === 'pdf') return true;

    return false;
  }

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const outputDir = path.dirname(inputFile.path);
    const baseName = path.basename(inputFile.path, path.extname(inputFile.path));
    const scriptPath = getEngineWorkerPath('engines/pdf/pdfWorker.py');

    let action = 'compress';
    const dst = targetFormat.toLowerCase();
    let expectedOutput = path.join(outputDir, `${baseName}_compressed.pdf`);
    let args: string[] = [];

    if (dst.includes('merge')) {
      action = 'merge';
      expectedOutput = path.join(outputDir, `${baseName}_merged.pdf`);
      args = [action, JSON.stringify([inputFile.path]), expectedOutput];
    } else if (dst.includes('split')) {
      action = 'split';
      expectedOutput = path.join(outputDir, `${baseName}_split`);
      args = [action, inputFile.path, expectedOutput, 'every_page'];
    } else if (dst.includes('watermark')) {
      action = 'watermark';
      expectedOutput = path.join(outputDir, `${baseName}_watermarked.pdf`);
      const text = String(options?.watermarkText || 'CONFIDENTIAL');
      args = [action, inputFile.path, expectedOutput, text];
    } else if (dst.includes('number')) {
      action = 'page_numbers';
      expectedOutput = path.join(outputDir, `${baseName}_numbered.pdf`);
      args = [action, inputFile.path, expectedOutput];
    } else if (dst.includes('rotate')) {
      action = 'rotate';
      expectedOutput = path.join(outputDir, `${baseName}_rotated.pdf`);
      const deg = String(options?.rotateDegrees || 90);
      args = [action, inputFile.path, expectedOutput, deg];
    } else if (dst.includes('image')) {
      action = 'extract_images';
      expectedOutput = path.join(outputDir, `${baseName}_extracted_images`);
      args = [action, inputFile.path, expectedOutput];
    } else if (dst.includes('table') || dst === 'xlsx' || dst === 'csv') {
      action = 'extract_tables';
      const ext = dst === 'xlsx' ? 'xlsx' : 'csv';
      expectedOutput = path.join(outputDir, `${baseName}_tables.${ext}`);
      args = [action, inputFile.path, expectedOutput];
    } else if (dst.includes('print')) {
      action = 'print_optimize';
      expectedOutput = path.join(outputDir, `${baseName}_study_print.pdf`);
      args = [action, inputFile.path, expectedOutput];
    } else {
      // Default compress
      action = 'compress';
      expectedOutput = path.join(outputDir, `${baseName}_compressed.pdf`);
      args = [action, inputFile.path, expectedOutput];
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
            error: resultData?.error || stderrText || `PDF action failed with exit code ${code}`
          });
        }
      });

      proc.on('error', (err) => {
        resolve({
          success: false,
          durationMs: Date.now() - startTime,
          error: `Failed to spawn Python process: ${err.message}`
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
