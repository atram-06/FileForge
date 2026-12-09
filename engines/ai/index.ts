import {
  ConversionOptions,
  ConversionResult,
  IConversionEngine,
  ProgressListener,
  probePythonModules,
  resolveOutputPath,
  runPythonWorker
} from '../base';
import { EngineInfo, FileItem } from '../../src/shared/types';
import { resolveStoragePaths } from '../../src/main/storage/paths';

const OCR_INPUTS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif', 'pdf'];
const MEDIA_TRANSCRIBE_INPUTS = ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'aac', 'mp4', 'mkv', 'avi', 'mov', 'webm'];

export class OfflineAIEngine implements IConversionEngine {
  readonly id = 'offline-ai-engine';
  readonly name = 'Offline AI, OCR & Whisper Engine';
  readonly category = 'ai-studio';
  readonly supportedInputFormats = [...OCR_INPUTS, ...MEDIA_TRANSCRIBE_INPUTS];
  readonly supportedOutputFormats = ['ocr-txt', 'ocr-docx', 'searchable-pdf', 'srt', 'vtt', 'transcript-txt'];

  async checkDependencies() {
    return probePythonModules(
      ['fitz', 'PIL', 'docx', 'whisper', 'torch', 'imageio_ffmpeg'],
      'PyMuPDF + Pillow + Whisper + Torch'
    );
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();
    if (OCR_INPUTS.includes(src) && ['ocr-txt', 'ocr-docx', 'searchable-pdf'].includes(dst)) {
      return true;
    }
    if (MEDIA_TRANSCRIBE_INPUTS.includes(src) && ['srt', 'vtt', 'transcript-txt'].includes(dst)) {
      return true;
    }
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
        error: `Unsupported AI/OCR operation: ${src} -> ${dst}`
      };
    }

    if (['ocr-txt', 'ocr-docx', 'searchable-pdf'].includes(dst)) {
      const lang = String(options?.language || 'en');
      if (dst === 'searchable-pdf') {
        const outPath = resolveOutputPath(inputFile.path, '_searchable', 'pdf', options);
        return runPythonWorker(
          'engines/ai/ocrWorker.py',
          ['searchable_pdf', inputFile.path, outPath, lang],
          startTime,
          outPath,
          options,
          onProgress
        );
      }
      const ext = dst === 'ocr-docx' ? 'docx' : 'txt';
      const outPath = resolveOutputPath(inputFile.path, '_ocr', ext, options);
      return runPythonWorker(
        'engines/ai/ocrWorker.py',
        ['extract', inputFile.path, lang, outPath],
        startTime,
        outPath,
        options,
        onProgress
      );
    }

    const fmt = dst === 'vtt' ? 'vtt' : dst === 'transcript-txt' ? 'txt' : 'srt';
    const outPath = resolveOutputPath(inputFile.path, '_transcript', fmt, options);
    const modelName = String(options?.whisperModel || 'base');
    const lang = String(options?.language || 'auto');
    const { modelsDir } = resolveStoragePaths();

    return runPythonWorker(
      'engines/ai/transcribeWorker.py',
      ['transcribe', inputFile.path, outPath, fmt, modelName, lang, modelsDir],
      startTime,
      outPath,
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
