import React, { useEffect, useState } from 'react';
import { FileItem, PdfInfoResult } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  FileStack,
  UploadCloud,
  ArrowUp,
  ArrowDown,
  Trash2,
  FolderOpen,
  ExternalLink,
  Scissors,
  Layers,
  Shield,
  Sliders,
  XCircle,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

interface PDFStudioViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onAddFiles: (files: FileItem[]) => void;
  onRemoveFile: (id: string) => void;
  onRunOperation: (file: FileItem, targetFormat: string, options?: Record<string, unknown>) => Promise<string | null>;
  onCancelJob?: (jobId: string) => Promise<void>;
  activeJobProgress?: { jobId: string; progress: number; status: string; error?: string; outputPath?: string; cancelled?: boolean } | null;
}

type PdfTab = 'merge' | 'split' | 'tools';

export const PDFStudioView: React.FC<PDFStudioViewProps> = ({
  files,
  onSelectFiles,
  onRemoveFile,
  onRunOperation,
  onCancelJob,
  activeJobProgress
}) => {
  const pdfFiles = files.filter((f) => f.extension.toLowerCase() === 'pdf');
  const [tab, setTab] = useState<PdfTab>('merge');
  const [mergeList, setMergeList] = useState<FileItem[]>([]);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const [primaryInfo, setPrimaryInfo] = useState<PdfInfoResult | null>(null);
  const [outputDir, setOutputDir] = useState('');
  const [customOutputName, setCustomOutputName] = useState('');
  const [runningJobId, setRunningJobId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Split options
  const [splitMode, setSplitMode] = useState<'every_page' | 'range' | 'every_n' | 'extract_pages' | 'custom_ranges'>('every_page');
  const [splitRange, setSplitRange] = useState('1-2');
  const [splitEveryN, setSplitEveryN] = useState(2);

  // Tool options
  const [toolAction, setToolAction] = useState('compress');
  const [compressProfile, setCompressProfile] = useState<'balanced' | 'aggressive'>('balanced');
  const [rotateDeg, setRotateDeg] = useState(90);
  const [toolPageRange, setToolPageRange] = useState('');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.3);
  const [pageNumPosition, setPageNumPosition] = useState('bottom-right');
  const [nup, setNup] = useState(2);
  const [grayscale, setGrayscale] = useState(true);
  const [pdfPassword, setPdfPassword] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [metaSubject, setMetaSubject] = useState('');

  useEffect(() => {
    setMergeList(pdfFiles);
  }, [files]);

  useEffect(() => {
    let active = true;
    async function loadPdfMeta() {
      if (!window.fileForge?.getPdfInfo) return;
      for (const f of pdfFiles) {
        if (pageCounts[f.path] === undefined) {
          const info = await window.fileForge.getPdfInfo(f.path, f === pdfFiles[0] ? 12 : 0);
          if (active && info.success && typeof info.pageCount === 'number') {
            setPageCounts((prev) => ({ ...prev, [f.path]: info.pageCount! }));
            if (f === pdfFiles[0]) {
              setPrimaryInfo(info);
              if (info.metadata) {
                setMetaTitle(info.metadata.title || '');
                setMetaAuthor(info.metadata.author || '');
                setMetaSubject(info.metadata.subject || '');
              }
            }
          }
        }
      }
      if (pdfFiles.length === 0 && active) {
        setPrimaryInfo(null);
      }
    }
    loadPdfMeta();
    return () => {
      active = false;
    };
  }, [pdfFiles.map((f) => f.path).join('|')]);

  const primaryPdf = mergeList[0] || pdfFiles[0];

  const moveMergeItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= mergeList.length) return;
    const copy = [...mergeList];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setMergeList(copy);
  };

  const handleChooseOutputDir = async () => {
    const dir = await window.fileForge?.selectOutputFolder();
    if (dir) setOutputDir(dir);
  };

  const validatePageSpec = (spec: string, maxPages?: number): string | null => {
    if (!spec.trim()) return 'Please enter page numbers or ranges (e.g., 1-3, 5).';
    const tokens = spec.split(',').map((s) => s.trim()).filter(Boolean);
    if (tokens.length === 0) return 'Please enter at least one page number.';
    for (const tok of tokens) {
      if (tok.includes('-')) {
        const [a, b] = tok.split('-').map((n) => Number(n.trim()));
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a) {
          return `Invalid range "${tok}". Use format like 1-3.`;
        }
        if (maxPages && b > maxPages) {
          return `Page ${b} exceeds document length (${maxPages} pages).`;
        }
      } else {
        const p = Number(tok);
        if (!Number.isInteger(p) || p < 1) {
          return `Invalid page number "${tok}".`;
        }
        if (maxPages && p > maxPages) {
          return `Page ${p} exceeds document length (${maxPages} pages).`;
        }
      }
    }
    return null;
  };

  const executeMerge = async () => {
    setValidationError(null);
    if (mergeList.length < 2) {
      setValidationError('Select at least 2 PDF files to merge.');
      return;
    }
    const jobId = await onRunOperation(mergeList[0], 'merge', {
      inputPaths: mergeList.map((f) => f.path),
      outputDir: outputDir || undefined,
      outputFileName: customOutputName || undefined
    });
    if (jobId) setRunningJobId(jobId);
  };

  const executeSplit = async () => {
    setValidationError(null);
    if (!primaryPdf) return;
    if (splitMode !== 'every_page' && splitMode !== 'every_n') {
      const err = validatePageSpec(splitRange, primaryInfo?.pageCount);
      if (err) {
        setValidationError(err);
        return;
      }
    }
    const jobId = await onRunOperation(primaryPdf, 'split', {
      splitMode,
      pageRange: splitRange,
      splitEveryN,
      outputDir: outputDir || undefined
    });
    if (jobId) setRunningJobId(jobId);
  };

  const executeTool = async () => {
    setValidationError(null);
    if (!primaryPdf) return;
    if (['delete-pages', 'rearrange', 'duplicate-pages'].includes(toolAction)) {
      const err = validatePageSpec(toolPageRange, primaryInfo?.pageCount);
      if (err) {
        setValidationError(err);
        return;
      }
    }
    if ((toolAction === 'protect' || toolAction === 'unlock') && !pdfPassword.trim()) {
      setValidationError('Please enter a password.');
      return;
    }

    const opts: Record<string, unknown> = {
      outputDir: outputDir || undefined,
      outputFileName: customOutputName || undefined,
      profile: compressProfile,
      rotateDegrees: rotateDeg,
      pageRange: toolPageRange,
      watermarkText,
      opacity: watermarkOpacity,
      position: pageNumPosition,
      nup,
      grayscale,
      password: pdfPassword,
      metadata: { title: metaTitle, author: metaAuthor, subject: metaSubject }
    };
    const jobId = await onRunOperation(primaryPdf, toolAction, opts);
    if (jobId) setRunningJobId(jobId);
  };

  const showProgress = activeJobProgress && (!runningJobId || activeJobProgress.jobId === runningJobId);

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <FileStack className="w-3 h-3" />
            <span>Offline PDF Studio</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">PDF Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Merge, split, compress, rotate, reorder, watermark, encrypt, extract text/images/tables, and optimize for print.
          </p>
        </div>

        <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'merge' as const, label: 'Merge PDFs', icon: Layers },
            { id: 'split' as const, label: 'Split & Extract', icon: Scissors },
            { id: 'tools' as const, label: 'Edit & Security', icon: Shield }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setValidationError(null);
                }}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  tab === t.id ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {validationError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {showProgress && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 flex items-center space-x-2">
              {activeJobProgress.progress === 100 && !activeJobProgress.error ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : activeJobProgress.error ? (
                <XCircle className="w-4 h-4 text-rose-600" />
              ) : null}
              <span>{activeJobProgress.status}</span>
            </span>
            <div className="flex items-center space-x-2">
              <span className="font-mono font-bold text-indigo-600">{activeJobProgress.progress}%</span>
              {activeJobProgress.progress > 0 && activeJobProgress.progress < 100 && onCancelJob && runningJobId && (
                <button
                  type="button"
                  onClick={() => onCancelJob(runningJobId)}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-semibold hover:bg-rose-100 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all ${activeJobProgress.error ? 'bg-rose-500' : 'bg-indigo-600'}`}
              style={{ width: `${activeJobProgress.progress}%` }}
            />
          </div>
          {activeJobProgress.error && <p className="text-xs text-rose-600">{activeJobProgress.error}</p>}
          {activeJobProgress.outputPath && activeJobProgress.progress === 100 && (
            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={() => window.fileForge?.openFile(activeJobProgress.outputPath!)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Output</span>
              </button>
              <button
                type="button"
                onClick={() => window.fileForge?.openPathInExplorer(activeJobProgress.outputPath!)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Open Folder</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {pdfFiles.length === 0 ? (
            <div
              onClick={onSelectFiles}
              className="rounded-3xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-white p-12 text-center cursor-pointer transition-all"
            >
              <UploadCloud className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">Select PDF File(s)</h3>
              <p className="text-xs text-slate-400 mt-1">
                Pick one or multiple PDF files to merge, split, edit, or secure locally.
              </p>
              <button
                type="button"
                className="mt-4 px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                + Choose PDFs
              </button>
            </div>
          ) : tab === 'merge' ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Final Merge Order ({mergeList.length} PDFs)
                </h3>
                <button
                  type="button"
                  onClick={onSelectFiles}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  + Add More PDFs
                </button>
              </div>
              <div className="space-y-2">
                {mergeList.map((f, idx) => (
                  <div key={f.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex items-center space-x-3 truncate pr-2">
                      <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="truncate">
                        <p className="font-semibold text-slate-800 truncate">{f.name}</p>
                        <p className="text-[11px] text-slate-400 font-mono">
                          {formatFileSize(f.size)} • {pageCounts[f.path] !== undefined ? `${pageCounts[f.path]} pages` : 'Reading pages...'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveMergeItem(idx, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mergeList.length - 1}
                        onClick={() => moveMergeItem(idx, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFile(f.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">{primaryPdf.name}</h3>
                  <p className="text-xs text-slate-400">
                    {formatFileSize(primaryPdf.size)} • {primaryInfo?.pageCount ?? '...'} pages
                    {primaryInfo?.isEncrypted ? ' • Encrypted' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSelectFiles}
                  className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Change PDF
                </button>
              </div>

              {primaryInfo?.previews && primaryInfo.previews.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">Page Previews (First {primaryInfo.previews.length} pages)</p>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-96 overflow-y-auto p-1">
                    {primaryInfo.previews.map((p) => (
                      <div key={p.page} className="border border-slate-200 rounded-xl p-1.5 bg-slate-50 text-center">
                        <img src={p.dataUrl} alt={`Page ${p.page}`} className="w-full h-auto rounded border border-slate-200" />
                        <span className="text-[10px] font-bold text-slate-500 mt-1 block">Page {p.page}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Controls Panel */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 h-fit">
          <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>{tab === 'merge' ? 'Merge Options' : tab === 'split' ? 'Split Options' : 'PDF Operation'}</span>
          </div>

          {tab === 'merge' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Custom Output Filename (optional)</label>
                <input
                  type="text"
                  value={customOutputName}
                  onChange={(e) => setCustomOutputName(e.target.value)}
                  placeholder="merged_document.pdf"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Output Folder (optional)</label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    readOnly
                    value={outputDir || 'Same folder as first PDF'}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleChooseOutputDir}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
                  >
                    Browse
                  </button>
                </div>
              </div>
              <button
                type="button"
                disabled={mergeList.length < 2}
                onClick={executeMerge}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Merge {mergeList.length} PDFs
              </button>
            </div>
          )}

          {tab === 'split' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Split Mode</label>
                <select
                  value={splitMode}
                  onChange={(e) => setSplitMode(e.target.value as typeof splitMode)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="every_page">Split Every Page (Individual PDFs)</option>
                  <option value="every_n">Split Every N Pages</option>
                  <option value="range">Extract Single Page Range</option>
                  <option value="extract_pages">Extract Selected Pages (1 Combined PDF)</option>
                  <option value="custom_ranges">Multiple Custom Ranges (1 PDF per range)</option>
                </select>
              </div>

              {splitMode === 'every_n' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pages per file (N)</label>
                  <input
                    type="number"
                    min={1}
                    value={splitEveryN}
                    onChange={(e) => setSplitEveryN(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>
              )}

              {splitMode !== 'every_page' && splitMode !== 'every_n' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Page Numbers / Ranges</label>
                  <input
                    type="text"
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    placeholder="e.g. 1-3, 5, 7-9"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Output Folder (optional)</label>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    readOnly
                    value={outputDir || 'Auto folder next to PDF'}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleChooseOutputDir}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
                  >
                    Browse
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!primaryPdf}
                onClick={executeSplit}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Run PDF Split
              </button>
            </div>
          )}

          {tab === 'tools' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Operation</label>
                <select
                  value={toolAction}
                  onChange={(e) => setToolAction(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="compress">Compress PDF</option>
                  <option value="rotate">Rotate Pages</option>
                  <option value="watermark">Add Watermark</option>
                  <option value="page-numbers">Add Page Numbers</option>
                  <option value="delete-pages">Delete Selected Pages</option>
                  <option value="rearrange">Rearrange Pages</option>
                  <option value="duplicate-pages">Duplicate Pages</option>
                  <option value="extract-images">Extract Embedded Images</option>
                  <option value="extract-text">Extract Text (.txt)</option>
                  <option value="csv">Extract Tables to CSV</option>
                  <option value="xlsx">Extract Tables to XLSX</option>
                  <option value="edit-metadata">Edit Metadata</option>
                  <option value="protect">Password Protect (AES-256)</option>
                  <option value="unlock">Remove Password</option>
                  <option value="print-optimize">Student Print Optimizer (2-Up / 4-Up)</option>
                </select>
              </div>

              {toolAction === 'compress' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Compression Profile</label>
                  <select
                    value={compressProfile}
                    onChange={(e) => setCompressProfile(e.target.value as 'balanced' | 'aggressive')}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  >
                    <option value="balanced">Balanced (Lossless streams & deflate)</option>
                    <option value="aggressive">Aggressive (Downsample images + deflate)</option>
                  </select>
                </div>
              )}

              {toolAction === 'rotate' && (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Rotation Angle</label>
                    <select
                      value={rotateDeg}
                      onChange={(e) => setRotateDeg(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                    >
                      <option value={90}>90° Clockwise</option>
                      <option value={180}>180°</option>
                      <option value={270}>270° (90° Counter-Clockwise)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Pages (blank = all)</label>
                    <input
                      type="text"
                      value={toolPageRange}
                      onChange={(e) => setToolPageRange(e.target.value)}
                      placeholder="e.g. 1, 3-4"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                    />
                  </div>
                </>
              )}

              {['delete-pages', 'rearrange', 'duplicate-pages'].includes(toolAction) && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {toolAction === 'rearrange' ? 'New Page Order (e.g. 3, 1, 2)' : 'Target Pages (e.g. 2, 4-5)'}
                  </label>
                  <input
                    type="text"
                    value={toolPageRange}
                    onChange={(e) => setToolPageRange(e.target.value)}
                    placeholder={toolAction === 'rearrange' ? '3, 1, 2' : '2, 4-5'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
              )}

              {toolAction === 'watermark' && (
                <>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Watermark Text</label>
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Opacity ({Math.round(watermarkOpacity * 100)}%)</label>
                    <input
                      type="range"
                      min={0.1}
                      max={0.9}
                      step={0.05}
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </>
              )}

              {toolAction === 'page-numbers' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Position</label>
                  <select
                    value={pageNumPosition}
                    onChange={(e) => setPageNumPosition(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
              )}

              {toolAction === 'edit-metadata' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    placeholder="Document Title"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                  <input
                    type="text"
                    value={metaAuthor}
                    onChange={(e) => setMetaAuthor(e.target.value)}
                    placeholder="Author"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                  <input
                    type="text"
                    value={metaSubject}
                    onChange={(e) => setMetaSubject(e.target.value)}
                    placeholder="Subject"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>
              )}

              {(toolAction === 'protect' || toolAction === 'unlock') && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {toolAction === 'protect' ? 'Set PDF Password' : 'Enter Current PDF Password'}
                  </label>
                  <input
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    placeholder="Enter password..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>
              )}

              {toolAction === 'print-optimize' && (
                <div className="space-y-2">
                  <select
                    value={nup}
                    onChange={(e) => setNup(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  >
                    <option value={2}>2-Up Sheet Layout</option>
                    <option value={4}>4-Up Sheet Layout</option>
                  </select>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                    <span>Convert pages to ink-saving grayscale</span>
                  </label>
                </div>
              )}

              <button
                type="button"
                disabled={!primaryPdf}
                onClick={executeTool}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Execute PDF Operation
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
