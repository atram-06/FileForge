import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IConversionEngine, ConversionOptions, ConversionResult, ProgressListener, getEngineWorkerPath } from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

export class DocumentEngine implements IConversionEngine {
  readonly id = 'document-studio-engine';
  readonly name = 'Document Studio Engine';
  readonly category = 'documents';
  readonly supportedInputFormats = ['pdf', 'docx', 'txt', 'md', 'markdown', 'xlsx', 'csv'];
  readonly supportedOutputFormats = ['docx', 'pdf', 'txt'];

  async checkDependencies(): Promise<{ available: boolean; status: 'ready' | 'missing'; version?: string }> {
    return { available: true, status: 'ready', version: 'PyMuPDF + python-docx + pandas + openpyxl' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (src === 'pdf' && (dst === 'docx' || dst === 'txt')) return true;
    if (src === 'docx' && dst === 'pdf') return true;
    if (src === 'txt' && (dst === 'pdf' || dst === 'docx')) return true;
    if ((src === 'md' || src === 'markdown') && dst === 'pdf') return true;
    if ((src === 'xlsx' || src === 'csv') && dst === 'pdf') return true;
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

    let conversionType = '';
    if (src === 'pdf' && dst === 'docx') conversionType = 'pdf_to_docx';
    else if (src === 'pdf' && dst === 'txt') conversionType = 'pdf_to_txt';
    else if (src === 'txt' && dst === 'pdf') conversionType = 'txt_to_pdf';
    else if (src === 'docx' && dst === 'pdf') conversionType = 'docx_to_pdf';
    else if ((src === 'md' || src === 'markdown') && dst === 'pdf') conversionType = 'markdown_to_pdf';
    else if ((src === 'xlsx' || src === 'csv') && dst === 'pdf') conversionType = 'excel_to_pdf';
    else {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        error: `Unsupported document conversion: ${src.toUpperCase()} -> ${dst.toUpperCase()}`
      };
    }

    const outputDir = path.dirname(inputFile.path);
    const baseName = path.basename(inputFile.path, path.extname(inputFile.path));
    const outputPath = path.join(outputDir, `${baseName}_converted.${dst}`);

    const scriptPath = getEngineWorkerPath('engines/documents/documentWorker.py');

    return new Promise((resolve) => {
      const proc = spawn('python', [scriptPath, conversionType, inputFile.path, outputPath]);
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
          resolve({
            success: true,
            outputPath: resultData.outputPath || outputPath,
            outputSizeBytes: resultData.outputSize || (fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0),
            durationMs: duration
          });
        } else {
          resolve({
            success: false,
            durationMs: duration,
            error: resultData?.error || stderrText || `Process failed with exit code ${code}`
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
