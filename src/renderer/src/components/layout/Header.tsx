import React from 'react';
import { Search, HardDrive, Plus, Bell, Settings as SettingsIcon, Sun, Moon } from 'lucide-react';
import { ModuleId, SystemStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';

interface HeaderProps {
  activeModule: ModuleId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectFiles: () => void;
  stats: SystemStats | null;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onOpenSettings?: () => void;
  onOpenHistory?: () => void;
}

const MODULE_TITLES: Record<string, string> = {
  home: 'Home',
  'universal-converter': 'Universal Converter',
  batch: 'Batch Processing',
  documents: 'Document Studio',
  'pdf-tools': 'PDF Studio',
  images: 'Image Studio',
  'image-enhancer': 'Image Enhancer',
  videos: 'Video Studio',
  audio: 'Audio Studio',
  archives: 'Archive Studio',
  'developer-tools': 'Developer Studio',
  'ai-studio': 'Offline AI Studio',
  'ocr-studio': 'OCR Studio',
  'student-studio': 'Student Studio',
  security: 'Security & Privacy',
  'file-manager': 'Smart File Manager',
  automation: 'Automation & Watcher',
  settings: 'Settings',
  history: 'Conversion History'
};

export const Header: React.FC<HeaderProps> = ({
  activeModule,
  searchQuery,
  onSearchChange,
  onSelectFiles,
  stats,
  theme = 'dark',
  onToggleTheme,
  onOpenSettings,
  onOpenHistory
}) => {
  const currentTitle = MODULE_TITLES[activeModule] || 'Studio';

  const usedRamBytes = stats ? stats.totalMemoryBytes - stats.freeMemoryBytes : 8 * 1024 * 1024 * 1024;
  const ramPercent = stats ? stats.memoryUsagePercent : 50;

  return (
    <header className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between z-10 select-none shrink-0 shadow-xs">
      {/* Title & Studio Mode Tag */}
      <div className="flex items-center space-x-3 min-w-[220px]">
        <h1 className="text-base font-bold text-slate-900 tracking-tight">{currentTitle}</h1>
        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-200/60">
          Studio Mode
        </span>
      </div>

      {/* Global Search Bar */}
      <div className="flex-1 max-w-xl mx-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search tools, conversions, and studios"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tools, conversions, studios (e.g. PDF to Word, Compress, OCR)..."
            className="w-full bg-slate-50 border border-slate-200 rounded-full pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition-all"
          />
        </div>
      </div>

      {/* Right Action Tools & System Health */}
      <div className="flex items-center space-x-3">
        {/* RAM Status Pill */}
        <div className="hidden lg:flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 font-medium">
          <HardDrive className="w-3.5 h-3.5 text-indigo-500" />
          <span>
            RAM {ramPercent}% ({formatFileSize(usedRamBytes)})
          </span>
          <div className="w-12 h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(ramPercent, 100)}%` }}
            />
          </div>
        </div>

        {/* Primary Add Files Button */}
        <button
          type="button"
          onClick={onSelectFiles}
          aria-label="Add files to FileForge"
          className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold shadow-sm shadow-indigo-500/25 transition-all hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Files</span>
        </button>

        {/* Secondary Icons */}
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenHistory}
          aria-label="Activity History and Notifications"
          className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          title="Activity & Notifications"
        >
          <Bell className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open Settings"
          className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          title="Settings"
        >
          <SettingsIcon className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
