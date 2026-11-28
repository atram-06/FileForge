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
  Info,
  Shield,
  Layers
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
    <aside className="w-64 bg-slate-950/95 border-r border-slate-800/80 flex flex-col h-screen select-none relative z-20">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 via-indigo-600 to-purple-500 flex items-center justify-center shadow-lg shadow-brand-500/25 ring-1 ring-white/20">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-tight text-white flex items-center gap-1.5">
              FileForge
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-brand-500/20 text-brand-300 font-mono font-semibold border border-brand-500/30">
                v0.3.0
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">Offline Processing Studio</p>
          </div>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Core Tools */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">
            Dashboard & Converter
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'core').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Studios */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">
            Active Studios
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'studios').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Productivity Suite */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">
            Productivity & Security
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'productivity').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Application System */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">
            System & Logs
          </div>
          {MODULE_NAVIGATION.filter((m) => m.category === 'system').map((item) => {
            const Icon = ICON_MAP[item.icon] || FileText;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-md shadow-brand-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900/80'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Offline Shield Status */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/80">
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/80 border border-emerald-500/30 text-emerald-400 text-xs shadow-sm">
          <div className="flex items-center space-x-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="font-semibold text-[11px] text-slate-200">100% Offline Vault</span>
          </div>
          <Shield className="w-3.5 h-3.5 text-emerald-400" />
        </div>
      </div>
    </aside>
  );
};
