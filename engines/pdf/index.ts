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

const VALID_PDF_ACTIONS = [
  'merged-pdf',
  'merge',
  'split-pdf',
  'split',
  'compressed-pdf',
  'compress',
  'watermarked-pdf',
  'watermark',
  'numbered-pdf',
  'page-numbers',
  'rotated-pdf',
  'rotate',
  'print-optimized-pdf',
  'print-optimize',
  'delete-pages',
  'rearrange',
  'duplicate-pages',
  'extracted-images',
  'extract-images',
  'extract-text',
  'extracted-tables',
  'extract-tables',
  'edit-metadata',
  'protect',
  'unlock',
  'xlsx',
  'csv',
  'txt'
];

export class PdfEngine implements IConversionEngine {
  readonly id = 'pdf-studio-engine';
  readonly name = 'PDF Studio Engine';
  readonly category = 'pdf-tools';
  readonly supportedInputFormats = ['pdf', 'csv', 'xlsx'];
  readonly supportedOutputFormats = [
    'merged-pdf',
    'split-pdf',
    'compressed-pdf',
    'watermarked-pdf',
    'numbered-pdf',
    'rotated-pdf',
    'print-optimized-pdf',
    'delete-pages',
    'rearrange',
    'duplicate-pages',
    'extracted-images',
    'extract-text',
    'extracted-tables',
    'edit-metadata',
    'protect',
    'unlock',
    'pdf',
    'xlsx',
    'csv',
    'txt'
  ];

  async checkDependencies() {
    return probePythonModules(['fitz', 'pandas', 'openpyxl'], 'PyMuPDF + pandas + openpyxl');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (src === 'pdf' && VALID_PDF_ACTIONS.includes(dst)) return true;
    if ((src === 'xlsx' || src === 'csv') && dst === 'pdf') return true;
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

    // Properly handle spreadsheet -> PDF if routed through PdfEngine
    if ((src === 'xlsx' || src === 'csv') && dst === 'pdf') {
      const outPath = resolveOutputPath(inputFile.path, '_converted', 'pdf', options);
      return runPythonWorker(
        'engines/documents/documentWorker.py',
        ['excel_to_pdf', inputFile.path, outPath],
        startTime,
        outPath,
        options,
        onProgress
      );
    }

    let expectedOutput = '';
    let args: string[] = [];

    if (dst.includes('merge')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_merged', 'pdf', options);
      const inputPaths = Array.isArray(options?.inputPaths) && options.inputPaths.length > 0
        ? (options.inputPaths as string[])
        : [inputFile.path];
      args = ['merge', JSON.stringify(inputPaths), expectedOutput];
    } else if (dst.includes('split')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_split', '', options);
      const splitMode = String(options?.splitMode || 'every_page');
      const pageRange = String(options?.pageRange || '');
      const splitEveryN = String(options?.splitEveryN || 2);
      args = ['split', inputFile.path, expectedOutput, splitMode, pageRange, splitEveryN];
    } else if (dst.includes('watermark')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_watermarked', 'pdf', options);
      const text = String(options?.watermarkText || 'CONFIDENTIAL');
      const opacity = String(options?.opacity ?? 0.3);
      args = ['watermark', inputFile.path, expectedOutput, text, opacity];
    } else if (dst.includes('number')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_numbered', 'pdf', options);
      const position = String(options?.position || 'bottom-right');
      args = ['page_numbers', inputFile.path, expectedOutput, position];
    } else if (dst.includes('rotate')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_rotated', 'pdf', options);
      const deg = String(options?.rotateDegrees || 90);
      const pageRange = String(options?.pageRange || '');
      args = ['rotate', inputFile.path, expectedOutput, deg, pageRange];
    } else if (dst === 'delete-pages') {
      expectedOutput = resolveOutputPath(inputFile.path, '_trimmed', 'pdf', options);
      args = ['delete_pages', inputFile.path, expectedOutput, String(options?.pageRange || '')];
    } else if (dst === 'rearrange') {
      expectedOutput = resolveOutputPath(inputFile.path, '_rearranged', 'pdf', options);
      args = ['rearrange', inputFile.path, expectedOutput, String(options?.pageRange || '')];
    } else if (dst === 'duplicate-pages') {
      expectedOutput = resolveOutputPath(inputFile.path, '_duplicated', 'pdf', options);
      args = ['duplicate_pages', inputFile.path, expectedOutput, String(options?.pageRange || '1')];
    } else if (dst.includes('image')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_extracted_images', '', options);
      args = ['extract_images', inputFile.path, expectedOutput];
    } else if (dst === 'extract-text' || dst === 'txt') {
      expectedOutput = resolveOutputPath(inputFile.path, '_text', 'txt', options);
      args = ['extract_text', inputFile.path, expectedOutput];
    } else if (dst.includes('table') || dst === 'xlsx' || dst === 'csv') {
      const ext = dst === 'xlsx' ? 'xlsx' : 'csv';
      expectedOutput = resolveOutputPath(inputFile.path, '_tables', ext, options);
      args = ['extract_tables', inputFile.path, expectedOutput];
    } else if (dst === 'edit-metadata') {
      expectedOutput = resolveOutputPath(inputFile.path, '_metadata', 'pdf', options);
      args = ['edit_metadata', inputFile.path, expectedOutput, JSON.stringify(options?.metadata || {})];
    } else if (dst === 'protect') {
      expectedOutput = resolveOutputPath(inputFile.path, '_protected', 'pdf', options);
      args = ['protect', inputFile.path, expectedOutput, String(options?.password || '')];
    } else if (dst === 'unlock') {
      expectedOutput = resolveOutputPath(inputFile.path, '_unlocked', 'pdf', options);
      args = ['unlock', inputFile.path, expectedOutput, String(options?.password || '')];
    } else if (dst.includes('print')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_study_print', 'pdf', options);
      const nup = String(options?.nup || 2);
      const grayscale = options?.grayscale !== false ? 'true' : 'false';
      args = ['print_optimize', inputFile.path, expectedOutput, nup, grayscale];
    } else if (dst.includes('compress')) {
      expectedOutput = resolveOutputPath(inputFile.path, '_compressed', 'pdf', options);
      const profile = String(options?.profile || 'balanced');
      args = ['compress', inputFile.path, expectedOutput, profile];
    } else {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        error: `Unsupported PDF operation: ${targetFormat}`
      };
    }

    return runPythonWorker(
      'engines/pdf/pdfWorker.py',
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
