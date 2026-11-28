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
        // Web standard File object has name, size, type
        const ext = f.name.includes('.') ? f.name.split('.').pop()?.toLowerCase() || '' : '';
        droppedList.push({
          id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: f.name,
          path: (f as { path?: string }).path || f.name,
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
      {/* Drop Zone Box */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={onSelectFiles}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
          isDragOver
            ? 'border-brand-500 bg-brand-500/10 scale-[1.005]'
            : 'border-slate-800 hover:border-slate-700 bg-slate-900/40 hover:bg-slate-900/60'
        }`}
      >
        <div className="max-w-md mx-auto flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
            <UploadCloud className="w-7 h-7 animate-bounce-slow" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">
              Drag and drop files here, or <span className="text-brand-400 hover:underline">browse</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Supports PDF, DOCX, XLSX, PPTX, Images, Videos, Audio, Archives & Code.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">100% Offline</span>
            <span>•</span>
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Zero Cloud Uploads</span>
            <span>•</span>
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Multi-File Batch</span>
          </div>
        </div>
      </div>

      {/* Selected Files Drawer */}
      {files.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold text-white">Queue ({files.length} items)</span>
              <span className="text-xs text-slate-400">
                Total size: {formatFileSize(files.reduce((acc, f) => acc + f.size, 0))}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={onClearAll}
                className="text-xs text-rose-400 hover:text-rose-300 transition-colors"
              >
                Clear All
              </button>
              <button
                onClick={onConvert}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium shadow-md shadow-brand-500/20 transition-all"
              >
                <span>Convert Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
            {files.map((file) => (
              <div
                key={file.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 text-xs"
              >
                <div className="flex items-center space-x-3 overflow-hidden">
                  <div className="w-8 h-8 rounded bg-slate-800 flex items-center justify-center text-slate-300 font-mono font-bold text-[10px] uppercase shrink-0">
                    {file.extension || 'FILE'}
                  </div>
                  <div className="truncate">
                    <p className="text-slate-200 font-medium truncate">{file.name}</p>
                    <p className="text-[11px] text-slate-400">{formatFileSize(file.size)}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[11px]">
                    .{file.extension}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFile(file.id);
                    }}
                    className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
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
