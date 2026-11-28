import React from 'react';
import { UniversalDropZone } from './UniversalDropZone';
import { ToolGrid } from './ToolGrid';
import { FileItem, ModuleId, PresetItem } from '@shared/types';
import { Sliders, Zap } from 'lucide-react';

interface OverviewProps {
  files: FileItem[];
  presets: PresetItem[];
  searchQuery: string;
  onAddFiles: (files: FileItem[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onSelectFiles: () => void;
  onConvert: () => void;
  onSelectStudio: (id: ModuleId) => void;
}

export const Overview: React.FC<OverviewProps> = ({
  files,
  presets,
  searchQuery,
  onAddFiles,
  onRemoveFile,
  onClearAll,
  onSelectFiles,
  onConvert,
  onSelectStudio
}) => {
  return (
    <div className="space-y-6">
      {/* Banner Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-900/60 via-slate-900 to-indigo-950/60 border border-slate-800 p-6">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-400 text-xs font-medium">
            <Zap className="w-3.5 h-3.5" />
            <span>Zero Cloud Uploads • 100% Offline Processing</span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Universal Offline File Processing & AI Studio
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Convert, compress, edit, secure and automate your documents, images, audio, video and code files directly on your local hardware. No account, no cloud telemetry, no limits.
          </p>
        </div>
      </div>

      {/* Universal Drop Zone */}
      <UniversalDropZone
        files={files}
        onAddFiles={onAddFiles}
        onRemoveFile={onRemoveFile}
        onClearAll={onClearAll}
        onSelectFiles={onSelectFiles}
        onConvert={onConvert}
      />

      {/* Quick Presets Bar */}
      {presets.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-white">
              <Sliders className="w-3.5 h-3.5 text-brand-400" />
              <span>Smart One-Click Presets</span>
            </div>
            <button
              onClick={() => onSelectStudio('presets')}
              className="text-xs text-brand-400 hover:text-brand-300"
            >
              View All Presets
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {presets.slice(0, 4).map((p) => (
              <div
                key={p.id}
                onClick={onSelectFiles}
                className="p-3 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 cursor-pointer text-left transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-slate-400">{p.category}</span>
                  <span className="text-[10px] font-mono font-bold text-brand-400 uppercase">
                    .{p.targetFormat}
                  </span>
                </div>
                <h4 className="text-xs font-semibold text-white mt-1">{p.name}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{p.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Studios Tool Grid */}
      <ToolGrid onSelectStudio={onSelectStudio} searchFilter={searchQuery} />
    </div>
  );
};
