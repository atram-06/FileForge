import React from 'react';
import { MODULE_NAVIGATION } from '@shared/constants';
import { ModuleId } from '@shared/types';
import {
  LayoutDashboard,
  RefreshCw,
  FileText,
  FileStack,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Code2,
  Sparkles,
  ScanText,
  GraduationCap,
  ShieldCheck,
  Workflow,
  FolderSearch,
  Sliders,
  History,
  Settings,
  Info
} from 'lucide-react';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
}

const ICON_MAP: Record<string, React.ElementType> = {
  LayoutDashboard,
  RefreshCw,
  FileText,
  FileStack,
  Image: ImageIcon,
  Film,
  Music,
  Archive,
  Code2,
  Sparkles,
  ScanText,
  GraduationCap,
  ShieldCheck,
  Workflow,
  FolderSearch,
  Sliders,
  History,
  Settings,
  Info
};

export const Sidebar: React.FC<SidebarProps> = ({ activeModule, onSelectModule }) => {
  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-screen select-none">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center space-x-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-brand-500/20">
          <RefreshCw className="w-5 h-5 text-white animate-spin-slow" />
        </div>
        <div>
          <h1 className="font-bold text-base tracking-tight text-white flex items-center gap-1.5">
            FileForge
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 font-mono font-semibold">
              v0.0.1
            </span>
          </h1>
          <p className="text-xs text-slate-400">Universal Offline Studio</p>
        </div>
      </div>

      {/* Nav List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Core */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-1">
            General
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'core').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Studios */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-1">
            Studios
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'studios').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-medium">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Productivity */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-1">
            Productivity & Tools
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'productivity').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-medium">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* System */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-1">
            Application
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'system').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Offline Status Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-900/50">
        <div className="flex items-center space-x-2 px-2 py-1.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-medium">100% Offline Mode Active</span>
        </div>
      </div>
    </aside>
  );
};
