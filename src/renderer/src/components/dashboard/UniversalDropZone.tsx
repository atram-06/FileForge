import React from 'react';
import { UploadCloud, X, ArrowRight } from 'lucide-react';
import { FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';

interface UniversalDropZoneProps {
  files: FileItem[];
  onAddFiles: (newFiles: FileItem[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onSelectFiles: () => void;
  onConvert: () => void;
}

export const UniversalDropZone: React.FC<UniversalDropZoneProps> = ({
  files,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onSelectFiles,
  onConvert
}) => {
  const [isDragOver, setIsDragOver] = React.useState(false);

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
    <div className="w-full space-y-4">
      {/* Drop Zone Box with Gradient Border */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={onSelectFiles}
        className={`relative rounded-2xl p-9 text-center cursor-pointer transition-all border-2 border-dashed ${
          isDragOver
            ? 'border-brand-400 bg-brand-500/15 scale-[1.008] shadow-2xl shadow-brand-500/20'
            : 'border-slate-800 hover:border-brand-500/60 bg-gradient-to-b from-slate-900/60 to-slate-950/80 hover:bg-slate-900/80 shadow-lg'
        }`}
      >
        <div className="max-w-md mx-auto flex flex-col items-center justify-center space-y-3.5">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-600/20 via-indigo-500/20 to-purple-500/20 border border-brand-500/30 flex items-center justify-center text-brand-400 shadow-md">
            <UploadCloud className="w-8 h-8 text-brand-400 animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">
              Drag and drop files here, or <span className="text-brand-400 underline underline-offset-2">browse files</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Supports PDF, DOCX, XLSX, TXT, MD, Images (PNG/JPG/WEBP), Audio/Video, Archives & Code.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px] text-slate-400">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-300 font-medium">100% Offline</span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-300 font-medium">Zero Cloud Uploads</span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-300 font-medium">Batch Processing</span>
          </div>
        </div>
      </div>

      {/* Selected Files Queue Drawer */}
      {files.length > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4.5 space-y-3 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <span className="w-2 h-2 rounded-full bg-brand-400 animate-ping" />
              <span className="text-xs font-bold text-white">Conversion Queue ({files.length} items)</span>
              <span className="text-[11px] text-slate-400 font-mono">
                Total size: {formatFileSize(files.reduce((acc, f) => acc + f.size, 0))}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={onClearAll}
                className="text-xs text-rose-400 hover:text-rose-300 transition-colors font-medium"
              >
                Clear Queue
              </button>
              <button
                onClick={onConvert}
                className="flex items-center space-x-2 px-4 py-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-brand-500/25 transition-all active:scale-95"
              >
                <span>Convert All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {files.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 hover:border-slate-700 text-xs transition-colors"
              >
                <div className="flex items-center space-x-3 overflow-hidden">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/80 flex items-center justify-center text-brand-300 font-mono font-bold text-[10px] uppercase shrink-0 shadow-inner">
                    {file.extension || 'FILE'}
                  </div>
                  <div className="truncate">
                    <p className="text-slate-100 font-medium truncate">{file.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{formatFileSize(file.size)} • {file.path}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-slate-800/80 text-brand-400 font-mono text-[11px] font-semibold border border-slate-700">
                    .{file.extension}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFile(file.id);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                    title="Remove file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
