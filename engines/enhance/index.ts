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
import { resolveStoragePaths } from '../../src/main/storage/paths';

const ENHANCE_INPUTS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif'];
const ENHANCE_OUTPUTS = ['enhance', 'png', 'jpg', 'jpeg', 'webp', 'tiff', 'bmp'];

export class ImageEnhanceEngine implements IConversionEngine {
  readonly id = 'image-enhance-engine';
  readonly name = 'Offline Image Enhancement Engine';
  readonly category = 'image-enhancer';
  readonly supportedInputFormats = ENHANCE_INPUTS;
  readonly supportedOutputFormats = ENHANCE_OUTPUTS;

  async checkDependencies() {
    return probePythonModules(['cv2', 'numpy', 'PIL'], 'OpenCV + NumPy + Pillow');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();
    return ENHANCE_INPUTS.includes(src) && (dst === 'enhance' || ENHANCE_OUTPUTS.includes(dst));
  }

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const dst = targetFormat.toLowerCase();
    const chosenExt =
      dst === 'enhance'
        ? String(options?.outputFormat || inputFile.extension || 'png').toLowerCase()
        : dst;

    const finalExt =
      (options?.backgroundMode === 'remove' || options?.backgroundMode === 'transparent') &&
      chosenExt !== 'png' &&
      chosenExt !== 'webp'
        ? 'png'
        : chosenExt;

    const outputPath = resolveOutputPath(inputFile.path, '_enhanced', finalExt, options);
    const modelsDir = path.join(resolveStoragePaths().modelsDir, 'enhance');

    return runPythonWorker(
      'engines/enhance/enhanceWorker.py',
      ['enhance', inputFile.path, outputPath, JSON.stringify(options || {}), modelsDir],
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
