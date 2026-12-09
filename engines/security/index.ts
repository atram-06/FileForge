import path from 'path';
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

export class SecurityEngine implements IConversionEngine {
  readonly id = 'security-studio-engine';
  readonly name = 'Security & Privacy Engine';
  readonly category = 'security';
  readonly supportedInputFormats = [
    'pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'ffenc', '*'
  ];
  readonly supportedOutputFormats = [
    'ffenc', 'encrypt', 'decrypt', 'scrub-metadata', 'redact-pdf', 'redact-image'
  ];

  async checkDependencies() {
    return probePythonModules(['cryptography', 'fitz', 'cv2', 'PIL', 'docx', 'openpyxl'], 'AES-256-GCM + PyMuPDF + OpenCV');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (dst === 'ffenc' || dst === 'encrypt') return true;
    if ((src === 'ffenc' || dst === 'decrypt') && dst === 'decrypt') return true;
    if (dst === 'scrub-metadata') {
      return ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'tif'].includes(src);
    }
    if (src === 'pdf' && dst === 'redact-pdf') return true;
    if (['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'tif'].includes(src) && dst === 'redact-image') return true;

    return false;
  }

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const dst = targetFormat.toLowerCase();
    const src = inputFile.extension.toLowerCase();

    if (dst === 'ffenc' || dst === 'encrypt') {
      const outputPath = resolveOutputPath(inputFile.path, '', `${src ? `${src}.` : ''}ffenc`, {
        ...options,
        outputFileName: options?.outputFileName || `${path.basename(inputFile.path)}.ffenc`
      });
      return runPythonWorker(
        'engines/security/securityWorker.py',
        ['encrypt', inputFile.path, outputPath, String(options?.password || '')],
        startTime,
        outputPath,
        options,
        onProgress
      );
    }

    if (dst === 'decrypt') {
      // Recover original extension if input ends with <name>.<ext>.ffenc
      const withoutVault = inputFile.path.toLowerCase().endsWith('.ffenc')
        ? path.basename(inputFile.path.slice(0, -6))
        : path.basename(inputFile.path);
      const recoveredExt = path.extname(withoutVault).replace('.', '') || 'bin';
      const stem = path.basename(withoutVault, path.extname(withoutVault));
      const outputPath = resolveOutputPath(inputFile.path, '', recoveredExt, {
        ...options,
        outputFileName: options?.outputFileName || `${stem}_decrypted.${recoveredExt}`
      });
      return runPythonWorker(
        'engines/security/securityWorker.py',
        ['decrypt', inputFile.path, outputPath, String(options?.password || '')],
        startTime,
        outputPath,
        options,
        onProgress
      );
    }

    if (dst === 'scrub-metadata') {
      const outputPath = resolveOutputPath(inputFile.path, '_scrubbed', src, options);
      return runPythonWorker(
        'engines/security/securityWorker.py',
        ['scrub_metadata', inputFile.path, outputPath],
        startTime,
        outputPath,
        options,
        onProgress
      );
    }

    if (dst === 'redact-pdf') {
      const outputPath = resolveOutputPath(inputFile.path, '_redacted', 'pdf', options);
      return runPythonWorker(
        'engines/security/securityWorker.py',
        ['redact_pdf', inputFile.path, outputPath, JSON.stringify(options || {})],
        startTime,
        outputPath,
        options,
        onProgress
      );
    }

    if (dst === 'redact-image') {
      const outputPath = resolveOutputPath(inputFile.path, '_redacted', src || 'png', options);
      return runPythonWorker(
        'engines/security/securityWorker.py',
        ['redact_image', inputFile.path, outputPath, JSON.stringify(options || {})],
        startTime,
        outputPath,
        options,
        onProgress
      );
    }

    return {
      success: false,
      durationMs: Date.now() - startTime,
      error: `Unsupported security operation: ${targetFormat}`
    };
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
