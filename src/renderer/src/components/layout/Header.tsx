import React from 'react';
import { Search, Moon, Sun, Shield, FolderOpen } from 'lucide-react';
import { ModuleId } from '@shared/types';

interface HeaderProps {
  activeModule: ModuleId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectFiles: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeModule,
  searchQuery,
  onSearchChange,
  onSelectFiles
}) => {
  const [isDark, setIsDark] = React.useState(true);

  return (
    <header className="h-16 border-b border-slate-800 bg-slate-900/60 backdrop-blur-md px-6 flex items-center justify-between z-10">
      {/* Title & Path */}
      <div className="flex items-center space-x-3">
        <h2 className="text-lg font-semibold text-white capitalize">
          {activeModule.replace('-', ' ')}
        </h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
          Studio
        </span>
      </div>

      {/* Global Tool & File Search */}
      <div className="flex-1 max-w-md mx-6">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search tools, conversions, formats (e.g. PDF to Word, Resize PNG)..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-lg pl-9 pr-4 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 transition-colors"
          />
        </div>
      </div>

      {/* Quick Action Tools */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onSelectFiles}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-medium shadow-sm transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Open Files</span>
        </button>

        <div className="h-4 w-px bg-slate-800" />

        <div className="flex items-center space-x-1.5 text-xs text-slate-400 bg-slate-800/40 px-2.5 py-1 rounded-md border border-slate-800">
          <Shield className="w-3.5 h-3.5 text-emerald-400" />
          <span>Local Engine</span>
        </div>

        <button
          onClick={() => setIsDark(!isDark)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title="Toggle Theme"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-brand-400" />}
        </button>
      </div>
    </header>
  );
};
