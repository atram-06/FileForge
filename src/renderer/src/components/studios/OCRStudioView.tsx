import React, { useEffect, useState } from 'react';
import { FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  ScanText,
  UploadCloud,
  FileCheck2,
  Trash2,
  Globe,
  Layers,
  ShieldCheck,
  Copy,
  FolderOpen,
  Play,
  Loader2
} from 'lucide-react';

interface OCRStudioViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onRemoveFile: (id: string) => void;
  onNotify?: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const OCRStudioView: React.FC<OCRStudioViewProps> = ({
  files,
  onSelectFiles,
  onRemoveFile,
  onNotify
}) => {
  const [ocrMode, setOcrMode] = useState<'extract' | 'searchable_pdf'>('extract');
  const [exportFormat, setExportFormat] = useState<'txt' | 'docx'>('txt');
  const [language, setLanguage] = useState('en');
  const [backendInfo, setBackendInfo] = useState<{
    preferredBackend?: string;
    windowsOcr?: boolean;
    tesseract?: boolean;
    easyocrLocal?: boolean;
    windowsLanguages?: string[];
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{
    text?: string;
    pages?: Array<{ page: number; text: string; confidence: number; wordCount: number }>;
    avgConfidence?: number;
    backend?: string;
    outputPath?: string;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!window.fileForge?.probeOcrBackends) return;
    window.fileForge.probeOcrBackends().then(setBackendInfo).catch(() => {});
  }, []);

  const targetFile = files[0];

  const handleRunOCR = async () => {
    if (!targetFile) {
      onNotify?.('Select an image or scanned PDF file first.', 'error');
      return;
    }
    if (!window.fileForge?.runOcr) return;
    setRunning(true);
    setResult(null);
    try {
      const res = await window.fileForge.runOcr({
        filePath: targetFile.path,
        mode: ocrMode,
        language,
        exportFormat: ocrMode === 'extract' ? exportFormat : undefined
      });
      setResult(res);
      if (res.success) {
        onNotify?.(
          ocrMode === 'searchable_pdf'
            ? `Searchable PDF generated (${res.avgConfidence ?? 0}% confidence)`
            : `Extracted text from ${res.pages?.length || 1} page(s) (${res.avgConfidence ?? 0}% confidence)`,
          'success'
        );
      } else {
        onNotify?.(res.error || 'OCR failed', 'error');
      }
    } catch (err: unknown) {
      onNotify?.(err instanceof Error ? err.message : 'OCR error', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <ScanText className="w-3 h-3" />
            <span>100% Offline OCR Engine</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">OCR Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Recognize text from scanned PDFs and images locally, inspect confidence scores, export TXT/DOCX, or embed searchable PDF text layers.
          </p>
        </div>

        <div className="text-right text-[11px] bg-white border border-slate-200 rounded-xl px-3.5 py-2 shadow-xs">
          <p className="font-bold text-slate-800">
            Local Backend:{' '}
            <span className="text-purple-700 uppercase">
              {backendInfo?.preferredBackend || 'Probing...'}
            </span>
          </p>
          <p className="text-slate-500">
            {backendInfo?.windowsLanguages?.length
              ? `Offline Langs: ${backendInfo.windowsLanguages.join(', ')}`
              : 'Windows Native OCR / Tesseract / EasyOCR'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div
            onClick={onSelectFiles}
            className="rounded-2xl border-2 border-dashed border-slate-300 hover:border-purple-400 bg-white p-8 text-center cursor-pointer transition-all shadow-xs"
          >
            <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 mx-auto mb-2">
              <UploadCloud className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              Select scanned PDF or image (PNG, JPG, WEBP, TIFF, BMP)
            </h3>
            <p className="text-xs text-slate-400 mt-1">Processed locally on CPU with zero network uploads</p>
          </div>

          {files.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Active Input File
              </p>
              {files.slice(0, 1).map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="flex items-center space-x-3 truncate pr-3">
                    <FileCheck2 className="w-4 h-4 text-purple-600 shrink-0" />
                    <span className="font-semibold text-slate-800 truncate">{file.name}</span>
                    <span className="text-slate-400 font-mono text-[11px] shrink-0">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFile(file.id)}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Extracted Output Viewer */}
          {result && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">OCR Output</span>
                  {result.avgConfidence !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                      {result.avgConfidence}% Confidence
                    </span>
                  )}
                  {result.backend && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      {result.backend}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {result.text && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(result.text || '');
                        onNotify?.('Extracted text copied to clipboard.', 'success');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Text
                    </button>
                  )}
                  {result.outputPath && (
                    <button
                      type="button"
                      onClick={() => void window.fileForge?.openPathInExplorer(result.outputPath!)}
                      className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-xs font-semibold text-purple-700 flex items-center gap-1 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Show Saved File
                    </button>
                  )}
                </div>
              </div>

              {result.error ? (
                <p className="text-xs text-rose-600">{result.error}</p>
              ) : result.text ? (
                <textarea
                  readOnly
                  value={result.text}
                  rows={12}
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none"
                />
              ) : (
                <p className="text-xs text-emerald-700 font-semibold">
                  Searchable PDF successfully created at: {result.outputPath}
                </p>
              )}

              {result.pages && result.pages.length > 1 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {result.pages.map((pg) => (
                    <span
                      key={pg.page}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold"
                    >
                      Page {pg.page}: {pg.wordCount} words ({pg.confidence}%)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 h-fit">
          <h2 className="text-sm font-black text-slate-900">OCR Configuration</h2>

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1 mb-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Operation Mode</span>
            </label>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setOcrMode('extract')}
                className={`p-2.5 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                  ocrMode === 'extract'
                    ? 'bg-purple-50 border-purple-400 text-purple-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                Extract Text (TXT / DOCX)
              </button>
              <button
                type="button"
                onClick={() => setOcrMode('searchable_pdf')}
                className={`p-2.5 rounded-xl border text-left text-xs font-semibold cursor-pointer ${
                  ocrMode === 'searchable_pdf'
                    ? 'bg-purple-50 border-purple-400 text-purple-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                Create Searchable PDF Layer
              </button>
            </div>
          </div>

          {ocrMode === 'extract' && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                Export File Format
              </label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'txt' | 'docx')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="txt">Plain Text (.txt)</option>
                <option value="docx">Microsoft Word (.docx)</option>
              </select>
            </div>
          )}

          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1 mb-1.5">
              <Globe className="w-3.5 h-3.5" />
              <span>OCR Language</span>
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="en">English (en)</option>
              <option value="hi">Hindi (hi)</option>
              <option value="fr">French (fr)</option>
              <option value="de">German (de)</option>
              <option value="es">Spanish (es)</option>
              <option value="ja">Japanese (ja)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={running || !targetFile}
            onClick={() => void handleRunOCR()}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{running ? 'Running Offline OCR...' : 'Run Offline OCR'}</span>
          </button>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Runs locally via Windows Native OCR, local EasyOCR weights, or Tesseract-OCR without internet access.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
