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

export class ArchiveEngine implements IConversionEngine {
  readonly id = 'archive-studio-engine';
  readonly name = 'Archive Studio Engine';
  readonly category = 'archives';
  readonly supportedInputFormats = ['zip', 'tar', 'gz', 'tar.gz', 'tgz'];
  readonly supportedOutputFormats = ['zip', 'tar', 'gz', 'tar.gz', 'extracted-dir'];

  async checkDependencies() {
    return probePythonModules(['zipfile', 'tarfile', 'gzip'], 'Python zipfile + tarfile + gzip');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (['zip', 'tar', 'gz', 'tar.gz'].includes(dst)) return true;

    const archiveTypes = ['zip', 'tar', 'gz', 'tar.gz', 'tgz'];
    if (archiveTypes.includes(src) && (dst === 'extracted-dir' || dst === 'folder' || dst === 'extract')) return true;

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

    let expectedOutput = '';
    let args: string[] = [];

    if (dst === 'extracted-dir' || dst === 'extract' || dst === 'folder') {
      expectedOutput = resolveOutputPath(inputFile.path, '_extracted', '', options);
      const selected = Array.isArray(options?.selectedEntries) ? JSON.stringify(options.selectedEntries) : '';
      args = ['extract', inputFile.path, expectedOutput, selected];
    } else if (['zip', 'tar', 'gz', 'tar.gz'].includes(dst)) {
      const ext = dst === 'tar.gz' ? 'tar.gz' : dst;
      expectedOutput = resolveOutputPath(inputFile.path, '_archive', ext, options);
      const inputPaths = Array.isArray(options?.inputPaths) && options.inputPaths.length > 0
        ? (options.inputPaths as string[])
        : [inputFile.path];
      const level = String(options?.compressionLevel ?? 6);
      args = ['create', JSON.stringify(inputPaths), expectedOutput, ext, level];
    } else {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        error: `Unsupported archive operation: ${targetFormat}`
      };
    }

    return runPythonWorker(
      'engines/archives/archiveWorker.py',
      args,
      startTime,
      expectedOutput,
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
