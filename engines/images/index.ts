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

const STANDARD_IMAGE_INPUTS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif', 'gif', 'ico', 'svg', 'heic', 'heif'];
const STANDARD_IMAGE_OUTPUTS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif', 'gif', 'ico'];

export class ImageEngine implements IConversionEngine {
  readonly id = 'image-studio-engine';
  readonly name = 'Image Studio Engine';
  readonly category = 'images';
  readonly supportedInputFormats = [...STANDARD_IMAGE_INPUTS, 'pdf'];
  readonly supportedOutputFormats = [...STANDARD_IMAGE_OUTPUTS, 'pdf'];

  async checkDependencies() {
    return probePythonModules(['PIL', 'fitz'], 'Pillow + PyMuPDF');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (src === 'pdf' && ['png', 'jpg', 'jpeg', 'webp'].includes(dst)) return true;
    if (STANDARD_IMAGE_INPUTS.includes(src) && dst === 'pdf') return true;
    if (STANDARD_IMAGE_INPUTS.includes(src) && STANDARD_IMAGE_OUTPUTS.includes(dst)) return true;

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
        error: `Unsupported image conversion: ${src.toUpperCase()} -> ${dst.toUpperCase()}`
      };
    }

    let args: string[] = [];
    let expectedOutputPath = '';

    if (src === 'pdf' && ['png', 'jpg', 'jpeg', 'webp'].includes(dst)) {
      const imagesOutDir = resolveOutputPath(inputFile.path, `_pages_${dst}`, '', options);
      expectedOutputPath = imagesOutDir;
      const dpi = String(options?.dpi || 150);
      args = ['pdf_to_images', inputFile.path, imagesOutDir, dst, dpi];
    } else if (dst === 'pdf') {
      expectedOutputPath = resolveOutputPath(inputFile.path, '_converted', 'pdf', options);
      const inputPaths = Array.isArray(options?.inputPaths) && options.inputPaths.length > 0
        ? (options.inputPaths as string[])
        : [inputFile.path];
      args = ['images_to_pdf', JSON.stringify(inputPaths), expectedOutputPath];
    } else {
      expectedOutputPath = resolveOutputPath(inputFile.path, '_converted', dst, options);
      const imgOptions = {
        quality: options?.quality ?? 90,
        width: options?.width,
        height: options?.height,
        maintainAspectRatio: options?.maintainAspectRatio ?? true,
        crop: options?.crop,
        rotateDegrees: options?.rotateDegrees,
        flipHorizontal: options?.flipHorizontal,
        flipVertical: options?.flipVertical,
        stripMetadata: options?.stripMetadata ?? (options?.preserveMetadata === false)
      };
      args = ['convert_image', inputFile.path, expectedOutputPath, dst, JSON.stringify(imgOptions)];
    }

    return runPythonWorker(
      'engines/images/imageWorker.py',
      args,
      startTime,
      expectedOutputPath,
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
