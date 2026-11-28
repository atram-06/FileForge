import React from 'react';
import { UniversalDropZone } from './UniversalDropZone';
import { ToolGrid } from './ToolGrid';
import { FileItem, ModuleId, PresetItem } from '@shared/types';
import { Sliders, ShieldCheck, Zap, Cpu, Sparkles, ArrowRight } from 'lucide-react';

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
      {/* Modern Hero Glass Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-brand-950/40 border border-slate-800/80 p-6 shadow-2xl backdrop-blur-xl">
        {/* Glow backdrop element */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-400 text-xs font-medium shadow-sm">
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Zero Cloud Uploads • 100% Offline Processing</span>
            </div>
            
            <h1 className="text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-tight">
              Universal Offline File Processing &{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-400 via-indigo-300 to-cyan-400">
                AI Studio
              </span>
            </h1>
            
            <p className="text-xs lg:text-sm text-slate-300/90 leading-relaxed max-w-xl">
              Convert, compress, edit, secure and automate documents, images, video, audio and code directly on your local CPU/GPU. No accounts, zero cloud telemetry, infinite conversions.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
              <div className="flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Zero Telemetry</span>
              </div>
              <span className="text-slate-700">•</span>
              <div className="flex items-center space-x-1.5">
                <Cpu className="w-3.5 h-3.5 text-brand-400" />
                <span>Local Hardware Engines</span>
              </div>
              <span className="text-slate-700">•</span>
              <div className="flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>15 Specialized Offline Studios</span>
              </div>
            </div>
          </div>

          <div className="shrink-0 flex flex-col sm:flex-row md:flex-col gap-2">
            <button
              onClick={onSelectFiles}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-lg shadow-brand-500/20 transition-all flex items-center justify-center space-x-2 hover:scale-[1.02]"
            >
              <span>Add Local Files</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onSelectStudio('presets')}
              className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 text-slate-200 text-xs font-medium transition-all text-center"
            >
              Explore Presets
            </button>
          </div>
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
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-bold text-white uppercase tracking-wider">
              <Sliders className="w-4 h-4 text-brand-400" />
              <span>Smart Instant Presets</span>
            </div>
            <button
              onClick={() => onSelectStudio('presets')}
              className="text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors flex items-center space-x-1"
            >
              <span>View All Presets</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {presets.slice(0, 4).map((p) => (
              <div
                key={p.id}
                onClick={onSelectFiles}
                className="group relative p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-brand-500/40 hover:bg-slate-850/80 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-800/80 px-2 py-0.5 rounded">
                    {p.category}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-brand-400 bg-brand-500/10 border border-brand-500/20 px-1.5 py-0.5 rounded">
                    .{p.targetFormat}
                  </span>
                </div>
                <h4 className="text-xs font-semibold text-white group-hover:text-brand-400 transition-colors">
                  {p.name}
                </h4>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 leading-snug">
                  {p.description}
                </p>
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
