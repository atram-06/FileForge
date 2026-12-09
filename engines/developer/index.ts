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

export class DeveloperEngine implements IConversionEngine {
  readonly id = 'developer-studio-engine';
  readonly name = 'Developer Studio Engine';
  readonly category = 'developer';
  readonly supportedInputFormats = [
    'json', 'xml', 'yaml', 'yml', 'csv',
    'js', 'ts', 'tsx', 'jsx', 'py', 'java', 'c', 'cpp', 'rs', 'go', 'html', 'css', 'sql', 'sh', 'md'
  ];
  readonly supportedOutputFormats = [
    'json', 'xml', 'yaml', 'csv', 'pdf', 'checksum'
  ];

  async checkDependencies() {
    return probePythonModules(['yaml', 'defusedxml', 'pandas', 'fitz'], 'PyYAML + defusedxml + pandas + PyMuPDF');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (src === 'json' && ['json', 'xml', 'yaml', 'yml', 'csv'].includes(dst)) return true;
    if ((src === 'yaml' || src === 'yml') && ['json', 'xml', 'yaml', 'yml'].includes(dst)) return true;
    if (src === 'xml' && ['json', 'yaml', 'yml', 'xml'].includes(dst)) return true;
    if (src === 'csv' && dst === 'json') return true;

    const codeExts = ['js', 'ts', 'tsx', 'jsx', 'py', 'java', 'c', 'cpp', 'rs', 'go', 'html', 'css', 'sql', 'sh', 'md', 'json', 'yaml', 'yml', 'xml'];
    if (codeExts.includes(src) && dst === 'pdf') return true;

    if (dst === 'checksum' || dst === 'hash') return true;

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

    let action = '';
    let outExt = dst === 'yml' ? 'yaml' : dst;
    let suffix = '_converted';

    if (src === 'json' && (dst === 'yaml' || dst === 'yml')) action = 'json_to_yaml';
    else if (src === 'json' && dst === 'json') { action = 'format_json'; suffix = '_formatted'; }
    else if ((src === 'yaml' || src === 'yml') && dst === 'json') action = 'yaml_to_json';
    else if ((src === 'yaml' || src === 'yml') && (dst === 'yaml' || dst === 'yml')) { action = 'format_yaml'; suffix = '_formatted'; }
    else if ((src === 'yaml' || src === 'yml') && dst === 'xml') action = 'yaml_to_xml';
    else if (src === 'json' && dst === 'xml') action = 'json_to_xml';
    else if (src === 'xml' && dst === 'json') action = 'xml_to_json';
    else if (src === 'xml' && (dst === 'yaml' || dst === 'yml')) action = 'xml_to_yaml';
    else if (src === 'xml' && dst === 'xml') { action = 'format_xml'; suffix = '_formatted'; }
    else if (src === 'json' && dst === 'csv') action = 'json_to_csv';
    else if (src === 'csv' && dst === 'json') action = 'csv_to_json';
    else if (dst === 'pdf') {
      action = 'code_to_pdf';
      suffix = '_code';
    } else if (dst === 'checksum' || dst === 'hash') {
      action = 'checksum';
      suffix = '_checksums';
      outExt = 'json';
    } else {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        error: `Unsupported developer transformation: ${src.toUpperCase()} -> ${dst.toUpperCase()}`
      };
    }

    const expectedOutput = resolveOutputPath(inputFile.path, suffix, outExt, options);
    return runPythonWorker(
      'engines/developer/devWorker.py',
      [action, inputFile.path, expectedOutput],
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
