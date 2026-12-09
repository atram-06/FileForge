import React, { useEffect, useState } from 'react';
import { FileItem, HistoryRecord } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  UploadCloud,
  Settings2,
  RefreshCw,
  Check,
  ArrowRight,
  FileText,
  Clock,
  Trash2,
  XCircle
} from 'lucide-react';

interface UniversalConverterViewProps {
  files: FileItem[];
  onAddFiles: (newFiles: FileItem[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onSelectFiles: () => void;
  onConvert: (targetFormat?: string, options?: Record<string, unknown>) => Promise<string | null> | void;
  onViewHistory?: () => void;
}

export const UniversalConverterView: React.FC<UniversalConverterViewProps> = ({
  files,
  onAddFiles,
  onRemoveFile,
  onSelectFiles,
  onConvert,
  onViewHistory
}) => {
  const [outputFormat, setOutputFormat] = useState('DOCX');
  const [optimizationProfile, setOptimizationProfile] = useState<'Fast' | 'Balanced' | 'High'>('Balanced');
  const [preserveLayout, setPreserveLayout] = useState(true);
  const [batchConversion, setBatchConversion] = useState(true);
  const [mergeOutput, setMergeOutput] = useState(false);
  const [outputDir, setOutputDir] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [recentConversions, setRecentConversions] = useState<HistoryRecord[]>([]);

  useEffect(() => {
    let active = true;
    async function loadRecent() {
      if (!window.fileForge?.getHistory) return;
      try {
        const records = await window.fileForge.getHistory();
        if (active && Array.isArray(records)) {
          setRecentConversions(records.slice(0, 5));
        }
      } catch {
        // Ignore
      }
    }
    loadRecent();
    return () => {
      active = false;
    };
  }, [files.length]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedList: FileItem[] = [];
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const f = e.dataTransfer.files[i];
        const ext = f.name.includes('.') ? f.name.split('.').pop()?.toLowerCase() || '' : '';
        let realPath = '';
        if (window.fileForge?.getPathForFile) {
          try {
            realPath = window.fileForge.getPathForFile(f);
          } catch {}
        }
        if (!realPath) {
          realPath = (f as { path?: string }).path || f.name;
        }

        droppedList.push({
          id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: f.name,
          path: realPath,
          size: f.size,
          extension: ext,
          mimeType: f.type,
          lastModified: f.lastModified,
          status: 'idle'
        });
      }
      onAddFiles(droppedList);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Top Banner & Flow Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <RefreshCw className="w-3 h-3" />
            <span>Universal File Conversion</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Universal Converter</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Convert between 100+ formats with high-quality offline processing.
          </p>
        </div>

        {/* Interconnected Format Pills Graphic (from Mockup View 2) */}
        <div className="flex items-center space-x-2 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-xs">
          <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-bold text-xs border border-rose-100">
            PDF
          </span>
          <span className="text-slate-300 font-bold">&harr;</span>
          <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 font-bold text-xs border border-blue-100">
            DOCX
          </span>
          <span className="text-slate-300 font-bold">&harr;</span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-600 font-bold text-xs border border-emerald-100">
            XLSX
          </span>
          <span className="text-slate-300 font-bold">&harr;</span>
          <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-600 font-bold text-xs border border-purple-100">
            PNG
          </span>
        </div>
      </div>

      {/* Main 2-Column Work Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Dropzone & File Queue / Recent Conversions */}
        <div className="lg:col-span-2 space-y-6">
          {/* Large Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`rounded-3xl border-2 border-dashed p-10 text-center transition-all duration-200 bg-white ${
              isDragOver
                ? 'border-indigo-500 bg-indigo-50/30 shadow-md'
                : 'border-slate-300 hover:border-indigo-400 shadow-xs'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto mb-4">
              <UploadCloud className="w-7 h-7" />
            </div>

            <h3 className="text-base font-bold text-slate-800">
              Drag and drop files here, or{' '}
              <button
                type="button"
                onClick={onSelectFiles}
                className="text-indigo-600 hover:underline cursor-pointer"
              >
                browse files
              </button>
            </h3>

            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
              Supports PDF, DOCX, XLSX, TXT, MD, images (PNG/JPG/WEBP), audio/video, archives & more.
            </p>

            <button
              onClick={onSelectFiles}
              className="mt-5 inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-all hover:scale-[1.02] cursor-pointer"
            >
              <span>+ Add Files</span>
            </button>
          </div>

          {/* Active File Queue (if files are selected) */}
          {files.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Queued Files ({files.length})
                </h4>
                <button
                  onClick={onSelectFiles}
                  className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer"
                >
                  + Add More
                </button>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                  >
                    <div className="flex items-center space-x-3 truncate pr-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p className="text-slate-800 font-semibold truncate">{file.name}</p>
                        <p className="text-[11px] text-slate-400 font-mono">
                          {formatFileSize(file.size)} • {file.path}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => onRemoveFile(file.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                      title="Remove file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Conversions List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
                <Clock className="w-4 h-4 text-indigo-600" />
                <span>Recent Conversions</span>
              </div>
              <button
                type="button"
                onClick={() => onViewHistory?.()}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {recentConversions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No recent local conversions on this device.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {recentConversions.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between">
                    <div className="truncate max-w-[240px]">
                      <p className="font-semibold text-slate-800 truncate" title={item.inputFileName}>
                        {item.inputFileName}
                      </p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className="font-mono text-slate-500 font-bold text-[11px] uppercase">
                        {item.sourceFormat} &rarr; {item.targetFormat}
                      </span>
                      {item.status === 'success' ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          <Check className="w-3 h-3" />
                          <span>Completed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                          <XCircle className="w-3 h-3" />
                          <span>Failed</span>
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        {(item.durationMs / 1000).toFixed(2)}s
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1 Col): Conversion Settings Panel */}
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
              <Settings2 className="w-4 h-4 text-indigo-600" />
              <span>Conversion Settings</span>
            </div>

            {/* Output Format Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Output Format</label>
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400"
              >
                <option value="DOCX">DOCX (Word Document)</option>
                <option value="PDF">PDF (Portable Document Format)</option>
                <option value="XLSX">XLSX (Excel Spreadsheet)</option>
                <option value="TXT">TXT (Plain Text)</option>
                <option value="PNG">PNG (Image)</option>
                <option value="JPG">JPG (Image)</option>
                <option value="WEBP">WEBP (Modern Web Image)</option>
                <option value="ZIP">ZIP (Archive)</option>
              </select>
            </div>

            {/* Optimization Profile Segmented Control */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Optimization Profile</label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                {(['Fast', 'Balanced', 'High'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setOptimizationProfile(p)}
                    className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                      optimizationProfile === p
                        ? 'bg-white text-indigo-600 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Preserve layout & formatting</span>
                <button
                  type="button"
                  onClick={() => setPreserveLayout(!preserveLayout)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    preserveLayout ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      preserveLayout ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Batch conversion (multiple files)</span>
                <button
                  type="button"
                  onClick={() => setBatchConversion(!batchConversion)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    batchConversion ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      batchConversion ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Merge output into a single file</span>
                <button
                  type="button"
                  onClick={() => setMergeOutput(!mergeOutput)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    mergeOutput ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      mergeOutput ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Output Folder Picker */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Output Destination</label>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  readOnly
                  value={outputDir || 'Same directory as input file'}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-mono text-slate-500"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const dir = await window.fileForge?.selectOutputFolder();
                    if (dir) setOutputDir(dir);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Browse
                </button>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              onClick={() => {
                if (files.length === 0) {
                  onSelectFiles();
                } else {
                  const qualityMap = { Fast: 75, Balanced: 90, High: 98 };
                  onConvert(outputFormat.toLowerCase(), {
                    profile: optimizationProfile.toLowerCase(),
                    quality: qualityMap[optimizationProfile],
                    preserveMetadata: preserveLayout,
                    batch: batchConversion,
                    outputDir: outputDir || undefined,
                    inputPaths: mergeOutput && files.length > 1 ? files.map((f) => f.path) : undefined
                  });
                }
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-md shadow-indigo-500/25 transition-all hover:scale-[1.01] cursor-pointer"
            >
              {files.length === 0 ? 'Select Files to Convert' : `Convert ${files.length} File(s)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
