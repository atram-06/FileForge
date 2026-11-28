import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IConversionEngine, ConversionOptions, ConversionResult, ProgressListener, getEngineWorkerPath } from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

export class DeveloperEngine implements IConversionEngine {
  readonly id = 'developer-studio-engine';
  readonly name = 'Developer Studio Engine';
  readonly category = 'developer';
  readonly supportedInputFormats = [
    'json', 'xml', 'yaml', 'yml', 'csv',
    'js', 'ts', 'py', 'java', 'c', 'cpp', 'rs', 'go', 'html', 'css'
  ];
  readonly supportedOutputFormats = [
    'json', 'xml', 'yaml', 'csv', 'pdf', 'checksum'
  ];

  async checkDependencies(): Promise<{ available: boolean; status: 'ready' | 'missing'; version?: string }> {
    return { available: true, status: 'ready', version: 'PyYAML + pandas + hashlib' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    // Data conversions
    if (src === 'json' && ['xml', 'yaml', 'yml', 'csv'].includes(dst)) return true;
    if ((src === 'yaml' || src === 'yml') && (dst === 'json' || dst === 'xml')) return true;
    if (src === 'xml' && (dst === 'json' || dst === 'yaml')) return true;
    if (src === 'csv' && dst === 'json') return true;

    // Code to PDF
    const codeExts = ['js', 'ts', 'py', 'java', 'c', 'cpp', 'rs', 'go', 'html', 'css', 'json', 'yaml', 'xml'];
    if (codeExts.includes(src) && dst === 'pdf') return true;

    // Checksum
    if (dst === 'checksum' || dst === 'hash') return true;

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
    const scriptPath = getEngineWorkerPath('engines/developer/devWorker.py');

    let action = '';
    let expectedOutput = path.join(outputDir, `${baseName}_converted.${dst}`);

    if (src === 'json' && (dst === 'yaml' || dst === 'yml')) action = 'json_to_yaml';
    else if ((src === 'yaml' || src === 'yml') && dst === 'json') action = 'yaml_to_json';
    else if (src === 'json' && dst === 'xml') action = 'json_to_xml';
    else if (src === 'xml' && dst === 'json') action = 'xml_to_json';
    else if (src === 'json' && dst === 'csv') action = 'json_to_csv';
    else if (src === 'csv' && dst === 'json') action = 'csv_to_json';
    else if (dst === 'pdf') {
      action = 'code_to_pdf';
      expectedOutput = path.join(outputDir, `${baseName}_code.pdf`);
    } else if (dst === 'checksum' || dst === 'hash') {
      action = 'checksum';
      expectedOutput = path.join(outputDir, `${baseName}_checksums.json`);
    } else {
      action = 'json_to_yaml';
    }

    return new Promise((resolve) => {
      const proc = spawn('python', [scriptPath, action, inputFile.path, expectedOutput]);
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
            error: resultData?.error || stderrText || `Developer tool failed with exit code ${code}`
          });
        }
      });

      proc.on('error', (err) => {
        resolve({
          success: false,
          durationMs: Date.now() - startTime,
          error: `Failed to spawn developer worker: ${err.message}`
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
