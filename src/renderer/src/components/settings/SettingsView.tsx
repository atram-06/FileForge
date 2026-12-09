import React, { useState } from 'react';
import {
  Settings,
  Cpu,
  HardDrive,
  ShieldCheck,
  Workflow
} from 'lucide-react';

interface SettingsViewProps {
  defaultOutputDir?: string;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ defaultOutputDir }) => {
  const [activeTab, setActiveTab] = useState<'general' | 'performance' | 'storage' | 'privacy' | 'automation'>('general');
  const [startWithSystem, setStartWithSystem] = useState(false);
  const [checkForUpdates, setCheckForUpdates] = useState(true);
  const [showResourceUsage, setShowResourceUsage] = useState(true);
  const [outputPath, setOutputPath] = useState(defaultOutputDir || 'Downloads/FileForge');

  const handleSelectFolder = async () => {
    if (window.fileForge) {
      try {
        const folder = await window.fileForge.selectOutputFolder();
        if (folder) setOutputPath(folder);
      } catch (err) {
        console.error('Failed to select output folder:', err);
      }
    }
  };

  const navTabs = [
    { id: 'general' as const, label: 'General', desc: 'App behavior, appearance and updates', icon: Settings },
    { id: 'performance' as const, label: 'Performance', desc: 'CPU/GPU usage and processing speed', icon: Cpu },
    { id: 'storage' as const, label: 'Storage', desc: 'Local files, cache and output locations', icon: HardDrive },
    { id: 'privacy' as const, label: 'Privacy & Security', desc: 'Encryption, redaction and data protection', icon: ShieldCheck },
    { id: 'automation' as const, label: 'Automation', desc: 'Watch folders, batch rules and workflows', icon: Workflow }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Title Header (matching View 5 in Mockup) */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Customize FileForge for your workflow, performance and privacy.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Tabs (1 Col) */}
        <div className="space-y-1.5">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-start space-x-3 p-3.5 rounded-2xl text-left transition-all ${
                  isActive
                    ? 'bg-indigo-50/70 border border-indigo-200 text-indigo-900 shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className={`p-2 rounded-xl shrink-0 ${isActive ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold">{tab.label}</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{tab.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Content Panel (2 Cols) */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-sm font-bold text-slate-900">General Settings</h3>
              <p className="text-xs text-slate-400 mt-0.5">Basic app preferences and behavior</p>
            </div>

            {/* App Language */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">App Language</label>
              <select className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400">
                <option>English (United States)</option>
                <option>Spanish (Español)</option>
                <option>French (Français)</option>
                <option>German (Deutsch)</option>
                <option>Hindi (हिन्दी)</option>
                <option>Telugu (తెలుగు)</option>
              </select>
            </div>

            {/* Toggles */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Start with system</p>
                  <p className="text-[11px] text-slate-400">Launch FileForge when your system starts</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStartWithSystem(!startWithSystem)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    startWithSystem ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      startWithSystem ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Check for updates</p>
                  <p className="text-[11px] text-slate-400">Get notified about new offline releases</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckForUpdates(!checkForUpdates)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    checkForUpdates ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      checkForUpdates ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-800">Show system resource usage</p>
                  <p className="text-[11px] text-slate-400">Display RAM and CPU usage in the top bar</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowResourceUsage(!showResourceUsage)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    showResourceUsage ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      showResourceUsage ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Default output folder */}
            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-bold text-slate-700">Default output folder</label>
              <p className="text-[11px] text-slate-400">Where converted files are saved</p>
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={outputPath}
                  readOnly
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-600"
                />
                <button
                  type="button"
                  onClick={handleSelectFolder}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
