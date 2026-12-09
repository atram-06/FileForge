import React, { useState } from 'react';
import { ModuleId } from '@shared/types';
import {
  Home,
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
  Settings,
  Layers,
  ShieldAlert,
  History,
  Sliders,
  FolderSearch,
  Info,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  appVersion?: string;
}

interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ElementType;
  badge?: string;
  badgeType?: 'purple' | 'amber' | 'emerald';
}

const DASHBOARD_GROUP: NavItem[] = [
  { id: 'home', label: 'Home Dashboard', icon: Home },
  { id: 'universal-converter', label: 'Universal Converter', icon: RefreshCw },
  { id: 'batch', label: 'Batch Processing', icon: Layers }
];

const STUDIOS_GROUP: NavItem[] = [
  { id: 'documents', label: 'Document Studio', icon: FileText },
  { id: 'pdf-tools', label: 'PDF Studio', icon: FileStack },
  { id: 'images', label: 'Image Studio', icon: ImageIcon },
  { id: 'image-enhancer', label: 'AI Image Enhancer', icon: Sliders, badge: 'New', badgeType: 'emerald' },
  { id: 'videos', label: 'Video Studio', icon: Film },
  { id: 'audio', label: 'Audio Studio', icon: Music },
  { id: 'archives', label: 'Archive Studio', icon: Archive },
  { id: 'developer-tools', label: 'Developer Studio', icon: Code2 },
  { id: 'ai-studio', label: 'Offline AI Studio', icon: Sparkles, badge: 'Offline', badgeType: 'purple' },
  { id: 'ocr-studio', label: 'OCR Studio', icon: ScanText }
];

const PRODUCTIVITY_GROUP: NavItem[] = [
  { id: 'student-studio', label: 'Student Studio', icon: GraduationCap, badge: 'Pro', badgeType: 'amber' },
  { id: 'security', label: 'Security & Privacy', icon: ShieldCheck },
  { id: 'file-manager', label: 'Smart File Manager', icon: FolderSearch },
  { id: 'automation', label: 'Automation & Watcher', icon: Workflow },
  { id: 'history', label: 'Activity History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About & Diagnostics', icon: Info }
];

export const Sidebar: React.FC<SidebarProps> = ({ activeModule, onSelectModule, appVersion }) => {
  const [collapsed, setCollapsed] = useState(false);

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeModule === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectModule(item.id)}
        aria-current={isActive ? 'page' : undefined}
        title={item.label}
        className={`w-full flex items-center ${collapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-xl text-xs font-medium transition-all ${
          isActive
            ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25 font-semibold'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
        }`}
      >
        <div className="flex items-center space-x-2.5">
          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
          {!collapsed && <span>{item.label}</span>}
        </div>

        {!collapsed && item.badge && (
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
              item.badgeType === 'amber'
                ? 'bg-amber-100 text-amber-700'
                : 'bg-purple-100 text-purple-700'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Primary Sidebar"
      className={`${collapsed ? 'w-[72px]' : 'w-64'} bg-white border-r border-slate-200 flex flex-col justify-between select-none z-20 shrink-0 transition-all duration-200`}
    >
      <div className="p-3.5 space-y-5 overflow-y-auto">
        {/* Brand Header */}
        <div className={`flex items-center ${collapsed ? 'justify-center flex-col gap-2' : 'justify-between'} px-1 pt-1`}>
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="font-extrabold text-slate-900 tracking-tight text-sm">FileForge</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-200/60">
                    v{appVersion || '0.9.0'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 font-medium leading-none mt-0.5">
                  Offline Processing Studio
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav aria-label="Main Studios Navigation" className="space-y-4">
          {/* Dashboard & Converter */}
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Dashboard & Converter
              </p>
            )}
            <div className="space-y-0.5 mt-1.5">
              {DASHBOARD_GROUP.map(renderItem)}
            </div>
          </div>

          {/* Active Studios */}
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Active Studios
              </p>
            )}
            <div className="space-y-0.5 mt-1.5">
              {STUDIOS_GROUP.map(renderItem)}
            </div>
          </div>

          {/* Productivity & Security */}
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Productivity & Security
              </p>
            )}
            <div className="space-y-0.5 mt-1.5">
              {PRODUCTIVITY_GROUP.map(renderItem)}
            </div>
          </div>
        </nav>
      </div>

      {/* Bottom Vault Status */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div
          className={`flex items-center ${collapsed ? 'justify-center px-1' : 'justify-between px-3'} py-2 rounded-xl bg-white border border-slate-200/80 shadow-xs`}
          title="100% Offline Vault"
        >
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <ShieldAlert className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            {!collapsed && <span className="text-xs font-semibold text-slate-700">100% Offline Vault</span>}
          </div>
          {!collapsed && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
        </div>
      </div>
    </aside>
  );
};
