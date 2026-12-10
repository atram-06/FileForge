import React, { useEffect, useState } from 'react';
import { AppSettings, HardwareProfileInfo, PluginDescriptor } from '@shared/types';
import {
  Settings,
  Cpu,
  HardDrive,
  ShieldCheck,
  Workflow,
  Download,
  Upload
} from 'lucide-react';

interface SettingsViewProps {
  defaultOutputDir?: string;
  theme?: 'light' | 'dark';
  onThemeChange?: (theme: 'light' | 'dark') => Promise<void> | void;
  onNotify?: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  defaultOutputDir,
  theme,
  onThemeChange,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'performance' | 'storage' | 'privacy' | 'automation'>('general');
  const [hwProfile, setHwProfile] = useState<HardwareProfileInfo | null>(null);
  const [plugins, setPlugins] = useState<PluginDescriptor[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    historyTrackingEnabled: true,
    historyRetentionDays: 0,
    defaultOutputDir: defaultOutputDir || 'Downloads/FileForge',
    theme: theme || 'dark',
    startWithSystem: false,
    checkForUpdates: true,
    showResourceUsage: true,
    language: 'English (United States)'
  });

  useEffect(() => {
    if (theme) {
      setSettings((prev) => ({ ...prev, theme }));
    }
  }, [theme]);

  useEffect(() => {
    async function load() {
      if (!window.fileForge?.getSettings) return;
      try {
        const loaded = await window.fileForge.getSettings();
        setSettings((prev) => ({
          ...prev,
          ...loaded,
          defaultOutputDir: loaded.defaultOutputDir || defaultOutputDir || prev.defaultOutputDir
        }));
      } catch {
        // Ignore
      }
      if (window.fileForge?.getPerformanceProfile) {
        window.fileForge.getPerformanceProfile().then(setHwProfile).catch(() => {});
      }
      if (window.fileForge?.getRegisteredPlugins) {
        window.fileForge.getRegisteredPlugins().then((r) => setPlugins(r.plugins)).catch(() => {});
      }
    }
    load();
  }, [defaultOutputDir]);

  const updateField = async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    if (window.fileForge?.updateSettings) {
      try {
        const updated = await window.fileForge.updateSettings({ [key]: value });
        setSettings((prev) => ({ ...prev, ...updated }));
      } catch (err) {
        console.error('Failed to save setting:', err);
      }
    }
  };

  const handleSelectFolder = async () => {
    if (window.fileForge) {
      try {
        const folder = await window.fileForge.selectOutputFolder();
        if (folder) {
          await updateField('defaultOutputDir', folder);
          onNotify?.(`Default output folder updated to ${folder}`, 'success');
        }
      } catch (err) {
        console.error('Failed to select output folder:', err);
      }
    }
  };

  const navTabs = [
    { id: 'general' as const, label: 'General', desc: 'App behavior, appearance and updates', icon: Settings },
    { id: 'performance' as const, label: 'Performance', desc: 'CPU/GPU usage and processing speed', icon: Cpu },
    { id: 'storage' as const, label: 'Storage', desc: 'Local files, cache and output locations', icon: HardDrive },
    { id: 'privacy' as const, label: 'Privacy & Security', desc: 'History tracking, retention and backup', icon: ShieldCheck },
    { id: 'automation' as const, label: 'Automation', desc: 'Watch folders, batch rules and workflows', icon: Workflow }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Customize FileForge for your workflow, performance, local history, and privacy.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-1.5">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-start space-x-3 p-3.5 rounded-2xl text-left transition-all cursor-pointer ${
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

        <div className="md:col-span-2">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
            {activeTab === 'general' && (
              <>
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-bold text-slate-900">General Settings</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Basic app preferences persisted in local SQLite</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">App Language</label>
                  <select
                    value={settings.language || 'English (United States)'}
                    onChange={(e) => updateField('language', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400"
                  >
                    <option>English (United States)</option>
                    <option>Spanish (Español)</option>
                    <option>French (Français)</option>
                    <option>German (Deutsch)</option>
                    <option>Hindi (हिन्दी)</option>
                    <option>Telugu (తెలుగు)</option>
                  </select>
                </div>

                <div className="space-y-4 pt-2">
                  <div>
                    <label htmlFor="theme-select" className="block text-xs font-bold text-slate-800 mb-1.5">
                      Appearance Theme
                    </label>
                    <div className="grid grid-cols-2 gap-2" id="theme-select">
                      {(['light', 'dark'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={async () => {
                            if (onThemeChange) {
                              await onThemeChange(t);
                            } else {
                              await updateField('theme', t);
                              document.documentElement.classList.toggle('dark', t === 'dark');
                            }
                            setSettings((prev) => ({ ...prev, theme: t }));
                            onNotify?.(`Switched theme to ${t === 'dark' ? 'Dark Mode' : 'Light Mode'}.`, 'success');
                          }}
                          className={`p-2.5 rounded-xl border text-xs font-bold capitalize cursor-pointer ${
                            (settings.theme || 'dark') === t
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {t === 'dark' ? 'Dark Mode' : 'Light Mode'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Start with system</p>
                      <p className="text-[11px] text-slate-500">Launch FileForge when your system starts</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(settings.startWithSystem)}
                      aria-label="Toggle start with system"
                      onClick={() => updateField('startWithSystem', !settings.startWithSystem)}
                      className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        settings.startWithSystem ? 'bg-indigo-600' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                          settings.startWithSystem ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Check for updates</p>
                      <p className="text-[11px] text-slate-400">Optional check for new offline releases</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateField('checkForUpdates', !settings.checkForUpdates)}
                      className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        settings.checkForUpdates ? 'bg-indigo-600' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                          settings.checkForUpdates ? 'translate-x-4' : 'translate-x-0'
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
                      onClick={() => updateField('showResourceUsage', !settings.showResourceUsage)}
                      className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                        settings.showResourceUsage ? 'bg-indigo-600' : 'bg-slate-300'
                      }`}
                    >
                      <div
                        className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                          settings.showResourceUsage ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'storage' && (
              <>
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-bold text-slate-900">Storage & Output Locations</h3>
                  <p className="text-xs text-slate-400 mt-0.5">All application data is stored strictly in your device userData directory</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Default output folder</label>
                  <p className="text-[11px] text-slate-400">Where converted files are saved when no custom path is chosen</p>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={settings.defaultOutputDir || ''}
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
              </>
            )}

            {activeTab === 'privacy' && (
              <>
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-bold text-slate-900">Privacy, History Tracking & Backups</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    FileForge only logs operations performed inside FileForge on this device.
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-800">Enable local operation history tracking</p>
                    <p className="text-[11px] text-slate-400">Disable to run conversions without writing history records</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateField('historyTrackingEnabled', !settings.historyTrackingEnabled)}
                    className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                      settings.historyTrackingEnabled ? 'bg-indigo-600' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                        settings.historyTrackingEnabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">History retention period</label>
                  <select
                    value={settings.historyRetentionDays}
                    onChange={(e) => updateField('historyRetentionDays', Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                  >
                    <option value={0}>Keep Forever (Recommended)</option>
                    <option value={30}>Automatically delete records older than 30 days</option>
                    <option value={90}>Automatically delete records older than 90 days</option>
                    <option value={365}>Automatically delete records older than 365 days</option>
                  </select>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await window.fileForge?.backupHistory();
                      if (res?.success) onNotify?.(`History backed up to ${res.filePath}`, 'success');
                    }}
                    className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Backup History Database</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await window.fileForge?.restoreHistory();
                      if (res?.success) onNotify?.(`Restored ${res.importedCount} history record(s).`, 'success');
                    }}
                    className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Restore History Backup</span>
                  </button>
                </div>
              </>
            )}

            {activeTab === 'performance' && (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-bold text-slate-900">Performance Modes, Concurrency & Plugin Engines</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tune RAM, concurrency, preview resolution, tile sizes, and GPU/CPU fallback for your hardware.
                  </p>
                </div>

                {hwProfile && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] text-slate-500 font-bold uppercase">CPU Cores</p>
                      <p className="font-black text-slate-900">{hwProfile.cpuCores}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] text-slate-500 font-bold uppercase">System RAM</p>
                      <p className="font-black text-slate-900">{Math.round(hwProfile.totalMemoryMB / 1024)} GB</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Preview / Tile</p>
                      <p className="font-black text-slate-900">{hwProfile.previewMaxDimension} / {hwProfile.tileSizePx}px</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Process RSS</p>
                      <p className="font-black text-slate-900">{hwProfile.processRssMB} MB</p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-800">Resource Mode</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'low' as const, title: 'Low Resource', desc: '1 worker · 640px previews · lowest RAM' },
                      { id: 'balanced' as const, title: 'Balanced', desc: '2 workers · 1280px previews · default' },
                      { id: 'high' as const, title: 'High Performance', desc: 'Up to 4+ workers · GPU + 2048px' }
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={async () => {
                          await updateField('performanceMode', m.id);
                          const refreshed = await window.fileForge?.getPerformanceProfile();
                          if (refreshed) setHwProfile(refreshed);
                          onNotify?.(`Performance profile set to ${m.title}.`, 'success');
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer ${
                          (settings.performanceMode || 'balanced') === m.id
                            ? 'bg-indigo-50 border-indigo-400'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900">{m.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{m.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Worker Pool Concurrency</p>
                      <p className="text-[11px] text-slate-500">Max parallel jobs in batch pool</p>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={settings.maxConcurrency ?? 2}
                      onChange={async (e) => {
                        await updateField('maxConcurrency', Math.max(1, Math.min(8, Number(e.target.value))));
                        const refreshed = await window.fileForge?.getPerformanceProfile();
                        if (refreshed) setHwProfile(refreshed);
                      }}
                      className="w-16 px-2 py-1 border border-slate-300 rounded-lg bg-white text-xs font-bold"
                    />
                  </div>

                  <label className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between cursor-pointer">
                    <div>
                      <p className="text-xs font-bold text-slate-900">Prefer GPU Acceleration</p>
                      <p className="text-[11px] text-slate-500">
                        {hwProfile?.gpuDetails || 'Automatic CPU fallback when unavailable'}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.preferGpu !== false}
                      onChange={async (e) => {
                        await updateField('preferGpu', e.target.checked);
                        const refreshed = await window.fileForge?.getPerformanceProfile();
                        if (refreshed) setHwProfile(refreshed);
                      }}
                      className="w-4 h-4 accent-indigo-600"
                    />
                  </label>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-slate-800">
                    Registered Engines & Plugins ({plugins.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                    {plugins.map((pl) => (
                      <div key={pl.id} className="text-[11px] bg-white px-2.5 py-1.5 rounded border border-slate-200 flex items-center justify-between">
                        <span className="font-semibold text-slate-800 truncate">{pl.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase font-bold">
                          {pl.source}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'automation' && (
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-bold text-slate-900">Automation, System Tray & Notifications</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Configure background execution behavior. No folders are ever monitored unless explicitly configured inside Automation Studio.
                  </p>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Minimize to System Tray on Close</p>
                    <p className="text-[11px] text-slate-500">
                      Keeps active folder watchers & scheduled local workflows running when closing the window.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.minimizeToTray)}
                    onChange={(e) => void updateField('minimizeToTray', e.target.checked)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <div>
                    <p className="text-xs font-bold text-slate-900">Desktop Completion Notifications</p>
                    <p className="text-[11px] text-slate-500">
                      Show native OS notifications when background automation tasks finish or encounter an error.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.desktopNotificationsEnabled !== false}
                    onChange={(e) => void updateField('desktopNotificationsEnabled', e.target.checked)}
                    className="w-4 h-4 accent-indigo-600"
                  />
                </label>

                <div className="p-3 rounded-xl bg-indigo-50/50 border border-indigo-200 text-[11px] text-slate-700 space-y-1">
                  <p className="font-bold text-indigo-900">Keyboard Shortcuts</p>
                  <p>Ctrl+O: Select Files · Ctrl+H: History · Ctrl+Shift+A: Automation · Ctrl+,: Settings · Ctrl+/: Show Shortcuts</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
