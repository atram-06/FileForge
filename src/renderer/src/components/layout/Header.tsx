import React from 'react';
import { Search, Moon, Sun, FolderPlus, HardDrive } from 'lucide-react';
import { ModuleId, SystemStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';

interface HeaderProps {
  activeModule: ModuleId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectFiles: () => void;
  stats: SystemStats | null;
}

export const Header: React.FC<HeaderProps> = ({
  activeModule,
  searchQuery,
  onSearchChange,
  onSelectFiles,
  stats
}) => {
  const [isDark, setIsDark] = React.useState(true);

  return (
    <header className="h-16 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl px-6 flex items-center justify-between z-10 select-none">
      {/* Title & Active Module Tag */}
      <div className="flex items-center space-x-3">
        <h2 className="text-base font-bold text-white capitalize tracking-tight">
          {activeModule.replace('-', ' ')}
        </h2>
        <span className="text-[10px] uppercase font-mono font-semibold px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-400 border border-brand-500/20">
          Studio Mode
        </span>
      </div>

      {/* Global Search Bar */}
      <div className="flex-1 max-w-lg mx-6">
        <div className="relative group">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 group-focus-within:text-brand-400 transition-colors" />
          <input
            type="text"
            placeholder="Search tools, conversions, studios (e.g. PDF to Word, Merge, Compress, GIF)..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-all shadow-inner"
          />
        </div>
      </div>

      {/* Quick Actions & System Resource Pills */}
      <div className="flex items-center space-x-3">
        {stats && (
          <div className="hidden xl:flex items-center space-x-2 text-[11px] text-slate-300 bg-slate-900/90 px-3 py-1.5 rounded-xl border border-slate-800">
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            <span>RAM {stats.memoryUsagePercent}% ({formatFileSize(stats.totalMemoryBytes - stats.freeMemoryBytes)})</span>
          </div>
        )}

        <button
          onClick={onSelectFiles}
          className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-brand-500/25 transition-all active:scale-95"
        >
          <FolderPlus className="w-4 h-4" />
          <span>Add Files</span>
        </button>

        <div className="h-4 w-px bg-slate-800" />

        <button
          onClick={() => setIsDark(!isDark)}
          className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800 transition-all"
          title="Toggle Theme"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-brand-400" />}
        </button>
      </div>
    </header>
  );
};
