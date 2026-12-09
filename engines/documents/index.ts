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

export class DocumentEngine implements IConversionEngine {
  readonly id = 'document-studio-engine';
  readonly name = 'Document Studio Engine';
  readonly category = 'documents';
  readonly supportedInputFormats = ['pdf', 'docx', 'txt', 'md', 'markdown', 'html', 'htm', 'xlsx', 'xls', 'csv', 'pptx'];
  readonly supportedOutputFormats = ['docx', 'pdf', 'txt', 'xlsx', 'csv'];

  async checkDependencies() {
    return probePythonModules(['fitz', 'docx', 'pandas', 'openpyxl', 'markdown', 'defusedxml'], 'PyMuPDF + python-docx + pandas');
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();

    if (src === 'pdf' && (dst === 'docx' || dst === 'txt')) return true;
    if (src === 'docx' && (dst === 'pdf' || dst === 'txt')) return true;
    if (src === 'txt' && (dst === 'pdf' || dst === 'docx')) return true;
    if ((src === 'md' || src === 'markdown') && (dst === 'pdf' || dst === 'docx')) return true;
    if ((src === 'html' || src === 'htm') && dst === 'pdf') return true;
    if ((src === 'xlsx' || src === 'xls') && (dst === 'pdf' || dst === 'csv')) return true;
    if (src === 'csv' && (dst === 'pdf' || dst === 'xlsx')) return true;
    if (src === 'pptx' && dst === 'pdf') return true;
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

    let conversionType = '';
    if (src === 'pdf' && dst === 'docx') conversionType = 'pdf_to_docx';
    else if (src === 'pdf' && dst === 'txt') conversionType = 'pdf_to_txt';
    else if (src === 'docx' && dst === 'pdf') conversionType = 'docx_to_pdf';
    else if (src === 'docx' && dst === 'txt') conversionType = 'docx_to_txt';
    else if (src === 'txt' && dst === 'pdf') conversionType = 'txt_to_pdf';
    else if (src === 'txt' && dst === 'docx') conversionType = 'txt_to_docx';
    else if ((src === 'md' || src === 'markdown') && dst === 'pdf') conversionType = 'markdown_to_pdf';
    else if ((src === 'md' || src === 'markdown') && dst === 'docx') conversionType = 'markdown_to_docx';
    else if ((src === 'html' || src === 'htm') && dst === 'pdf') conversionType = 'html_to_pdf';
    else if ((src === 'xlsx' || src === 'xls' || src === 'csv') && dst === 'pdf') conversionType = 'excel_to_pdf';
    else if (src === 'csv' && dst === 'xlsx') conversionType = 'csv_to_xlsx';
    else if ((src === 'xlsx' || src === 'xls') && dst === 'csv') conversionType = 'xlsx_to_csv';
    else if (src === 'pptx' && dst === 'pdf') conversionType = 'pptx_to_pdf';
    else {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        error: `Unsupported document conversion: ${src.toUpperCase()} -> ${dst.toUpperCase()}`
      };
    }

    const outputPath = resolveOutputPath(inputFile.path, '_converted', dst, options);
    return runPythonWorker(
      'engines/documents/documentWorker.py',
      [conversionType, inputFile.path, outputPath],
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
