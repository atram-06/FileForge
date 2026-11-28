import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IConversionEngine, ConversionOptions, ConversionResult, ProgressListener, getEngineWorkerPath } from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

export class MediaEngine implements IConversionEngine {
  readonly id = 'media-studio-engine';
  readonly name = 'Media Studio Engine';
  readonly category = 'multimedia';
  readonly supportedInputFormats = [
    // Video
    'mp4', 'mkv', 'avi', 'webm', 'mov', 'gif',
    // Audio
    'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'
  ];
  readonly supportedOutputFormats = [
    'mp4', 'mkv', 'webm', 'gif',
    'mp3', 'wav', 'flac', 'aac', 'ogg'
  ];

  async checkDependencies(): Promise<{ available: boolean; status: 'ready' | 'missing'; version?: string }> {
    return { available: true, status: 'ready', version: 'FFmpeg (Bundled static)' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    const videoFormats = ['mp4', 'mkv', 'avi', 'webm', 'mov'];
    const audioFormats = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'];

    // Video to video
    if (videoFormats.includes(src) && videoFormats.includes(dst)) return true;
    // Video to GIF
    if (videoFormats.includes(src) && dst === 'gif') return true;
    // GIF to Video
    if (src === 'gif' && videoFormats.includes(dst)) return true;
    // Video to Audio extraction
    if (videoFormats.includes(src) && audioFormats.includes(dst)) return true;
    // Audio to Audio
    if (audioFormats.includes(src) && audioFormats.includes(dst)) return true;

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
    const scriptPath = getEngineWorkerPath('engines/media/mediaWorker.py');

    let action = 'video_transcode';
    const videoFormats = ['mp4', 'mkv', 'avi', 'webm', 'mov'];
    const audioFormats = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'];

    if (videoFormats.includes(src) && dst === 'gif') {
      action = 'video_to_gif';
    } else if (src === 'gif' && videoFormats.includes(dst)) {
      action = 'gif_to_video';
    } else if (videoFormats.includes(src) && audioFormats.includes(dst)) {
      action = 'extract_audio';
    } else if (audioFormats.includes(src) && audioFormats.includes(dst)) {
      action = 'audio_convert';
    } else {
      action = 'video_compress';
    }

    const outputPath = path.join(outputDir, `${baseName}_converted.${dst}`);
    const optionsJson = JSON.stringify(options || {});

    return new Promise((resolve) => {
      const proc = spawn('python', [scriptPath, action, inputFile.path, outputPath, optionsJson]);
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
          const finalPath = resultData.outputPath || outputPath;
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
            error: resultData?.error || stderrText || `FFmpeg task failed with exit code ${code}`
          });
        }
      });

      proc.on('error', (err) => {
        resolve({
          success: false,
          durationMs: Date.now() - startTime,
          error: `Failed to spawn media worker: ${err.message}`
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
