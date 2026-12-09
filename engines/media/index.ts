import {
  IConversionEngine,
  ConversionOptions,
  ConversionResult,
  ProgressListener,
  probePythonModules,
  resolveOutputPath,
  runPythonWorker
} from '../base';
import { FileItem, EngineInfo } from '../../src/shared/types';

const VIDEO_FORMATS = ['mp4', 'mkv', 'avi', 'webm', 'mov'];
const AUDIO_FORMATS = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'];

export class MediaEngine implements IConversionEngine {
  readonly id = 'media-studio-engine';
  readonly name = 'Media Studio Engine';
  readonly category = 'multimedia';
  readonly supportedInputFormats = [...VIDEO_FORMATS, 'gif', ...AUDIO_FORMATS];
  readonly supportedOutputFormats = [
    'mp4', 'mkv', 'avi', 'webm', 'mov', 'gif',
    'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a',
    'thumbnail', 'jpg', 'png'
  ];

  async checkDependencies() {
    return probePythonModules(['imageio_ffmpeg'], 'FFmpeg (imageio-ffmpeg)');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (VIDEO_FORMATS.includes(src) && VIDEO_FORMATS.includes(dst)) return true;
    if (VIDEO_FORMATS.includes(src) && dst === 'gif') return true;
    if (VIDEO_FORMATS.includes(src) && ['thumbnail', 'jpg', 'png'].includes(dst)) return true;
    if (src === 'gif' && VIDEO_FORMATS.includes(dst)) return true;
    if (VIDEO_FORMATS.includes(src) && AUDIO_FORMATS.includes(dst)) return true;
    if (AUDIO_FORMATS.includes(src) && AUDIO_FORMATS.includes(dst)) return true;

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

    if (!this.canConvert(src, dst)) {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        error: `Unsupported media conversion: ${src.toUpperCase()} -> ${dst.toUpperCase()}`
      };
    }

    let action = String(options?.mediaAction || '');
    let outExt = dst;

    if (!action) {
      if (VIDEO_FORMATS.includes(src) && ['thumbnail', 'jpg', 'png'].includes(dst)) {
        action = 'extract_thumbnail';
        outExt = dst === 'png' ? 'png' : 'jpg';
      } else if (options?.audioPath && VIDEO_FORMATS.includes(src)) {
        action = 'merge_av';
      } else if (VIDEO_FORMATS.includes(src) && dst === 'gif') {
        action = 'video_to_gif';
      } else if (src === 'gif' && VIDEO_FORMATS.includes(dst)) {
        action = 'gif_to_video';
      } else if (VIDEO_FORMATS.includes(src) && AUDIO_FORMATS.includes(dst)) {
        action = 'extract_audio';
      } else if (AUDIO_FORMATS.includes(src) && AUDIO_FORMATS.includes(dst)) {
        action = options?.normalize ? 'audio_normalize' : 'audio_convert';
      } else {
        action = options?.compress ? 'video_compress' : 'video_transcode';
      }
    } else if (action === 'extract_thumbnail' && dst === 'thumbnail') {
      outExt = 'jpg';
    }

    const outputPath = resolveOutputPath(inputFile.path, '_converted', outExt, options);
    const optionsJson = JSON.stringify(options || {});

    return runPythonWorker(
      'engines/media/mediaWorker.py',
      [action, inputFile.path, outputPath, optionsJson],
      startTime,
      outputPath,
      options,
      onProgress
    );
  }

  async getInfo(): Promise<EngineInfo> {
    const deps = await this.checkDependencies();
    return {
      id: this.id,
      name: this.name,
      category: this.category,
      supportedInputFormats: [...this.supportedInputFormats],
      supportedOutputFormats: [...this.supportedOutputFormats],
      isAvailable: deps.available,
      version: deps.version,
      dependencyStatus: deps.status,
      dependencyMessage: deps.message
    };
  }
}
