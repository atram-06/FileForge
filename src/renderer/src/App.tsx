import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { StatusBar } from './components/layout/StatusBar';
import { Overview } from './components/dashboard/Overview';
import { UniversalConverterView } from './components/converter/UniversalConverterView';
import { BatchProcessingView } from './components/converter/BatchProcessingView';
import { GenericStudioView } from './components/studios/GenericStudioView';
import { PDFStudioView } from './components/studios/PDFStudioView';
import { DeveloperStudioView } from './components/studios/DeveloperStudioView';
import { ImageEnhancerView } from './components/studios/ImageEnhancerView';
import { SecurityStudioView } from './components/studios/SecurityStudioView';
import { SmartFileManagerView } from './components/studios/SmartFileManagerView';
import { AutomationView } from './components/studios/AutomationView';
import { OfflineAIStudioView } from './components/studios/OfflineAIStudioView';
import { OCRStudioView } from './components/studios/OCRStudioView';
import { SettingsView } from './components/settings/SettingsView';
import { AboutView } from './components/settings/AboutView';
import { HistoryView } from './components/history/HistoryView';
import { FileItem, HistoryRecord, ModuleId, PresetItem, SystemStats } from '@shared/types';
import { DEFAULT_PRESETS } from '@shared/constants';

export const App: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [presets, setPresets] = useState<PresetItem[]>(DEFAULT_PRESETS);
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    type: 'info' | 'success' | 'error';
    outputPath?: string;
  } | null>(null);
  const [activeJobProgress, setActiveJobProgress] = useState<{
    jobId: string;
    progress: number;
    status: string;
    error?: string;
    outputPath?: string;
    outputFiles?: string[];
    cancelled?: boolean;
  } | null>(null);

  useEffect(() => {
    async function loadInitialData() {
      if (window.fileForge) {
        try {
          const stats = await window.fileForge.getSystemStats();
          setSystemStats(stats);
        } catch (err) {
          console.warn('System stats IPC call failed:', err);
        }

        try {
          const loadedPresets = await window.fileForge.getPresets();
          if (loadedPresets && loadedPresets.length > 0) {
            setPresets(loadedPresets);
          }
        } catch (err) {
          console.warn('Presets IPC call failed:', err);
        }

        try {
          const loadedSettings = await window.fileForge.getSettings();
          const initialTheme: 'light' | 'dark' = loadedSettings?.theme === 'light' ? 'light' : 'dark';
          setTheme(initialTheme);
          document.documentElement.classList.toggle('dark', initialTheme === 'dark');
        } catch {
          document.documentElement.classList.add('dark');
        }
      } else {
        document.documentElement.classList.add('dark');
        setSystemStats({
          platform: 'win32',
          arch: 'x64',
          cpuModel: 'Local CPU (Offline)',
          cpuCores: 8,
          totalMemoryBytes: 16 * 1024 * 1024 * 1024,
          freeMemoryBytes: 8 * 1024 * 1024 * 1024,
          memoryUsagePercent: 50,
          isOffline: true
        });
      }
    }

    loadInitialData();

    if (window.fileForge?.onConversionProgress) {
      const unsubscribe = window.fileForge.onConversionProgress((data) => {
        setActiveJobProgress(data);
        setNotification({
          message: data.error ? `${data.status}: ${data.error}` : `${data.status} (${data.progress}%)`,
          type: data.error || data.cancelled ? 'error' : data.progress === 100 ? 'success' : 'info',
          outputPath: data.outputPath
        });
      });
      return () => unsubscribe();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) {
        if (e.key === 'Escape' && showShortcutsModal) {
          setShowShortcutsModal(false);
        }
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'o') {
        e.preventDefault();
        void handleSelectFiles();
      } else if (key === 'h') {
        e.preventDefault();
        setActiveModule('history');
      } else if (key === ',') {
        e.preventDefault();
        setActiveModule('settings');
      } else if (e.shiftKey && key === 'a') {
        e.preventDefault();
        setActiveModule('automation');
      } else if (e.shiftKey && key === 's') {
        e.preventDefault();
        setActiveModule('security');
      } else if (key === '/') {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
      } else if (key === '1') {
        e.preventDefault();
        setActiveModule('home');
      } else if (key === '2') {
        e.preventDefault();
        setActiveModule('universal-converter');
      } else if (key === '3') {
        e.preventDefault();
        setActiveModule('pdf-tools');
      } else if (key === '4') {
        e.preventDefault();
        setActiveModule('image-enhancer');
      } else if (key === '5') {
        e.preventDefault();
        setActiveModule('automation');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showShortcutsModal]);

  const handleThemeChange = async (nextTheme: 'light' | 'dark') => {
    setTheme(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    if (window.fileForge?.updateSettings) {
      try {
        await window.fileForge.updateSettings({ theme: nextTheme });
      } catch (err) {
        console.error('Failed to persist theme:', err);
      }
    }
  };

  const handleToggleTheme = () => {
    void handleThemeChange(theme === 'dark' ? 'light' : 'dark');
  };

  const handleSelectFiles = async () => {
    if (window.fileForge) {
      try {
        const selected = await window.fileForge.selectFiles({ allowMultiple: true });
        if (selected && selected.length > 0) {
          setFiles((prev) => [...prev, ...selected]);
        }
      } catch (err) {
        console.error('File dialog error:', err);
      }
    }
  };

  const handleAddFiles = (newFiles: FileItem[]) => {
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleClearAll = () => {
    setFiles([]);
  };

  const runSingleConversion = async (
    file: FileItem,
    targetFormat: string,
    options?: Record<string, unknown>
  ): Promise<string | null> => {
    if (!window.fileForge) {
      setNotification({
        message: 'Offline native bridge not connected. Please restart FileForge.',
        type: 'error'
      });
      return null;
    }

    try {
      const resp = await window.fileForge.startConversion({
        file,
        targetFormat,
        options
      });
      if (!resp.success && resp.error) {
        setNotification({
          message: resp.error,
          type: 'error'
        });
        return null;
      }
      return resp.jobId;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setNotification({
        message: `Error converting ${file.name}: ${msg}`,
        type: 'error'
      });
      return null;
    }
  };

  const handleCancelJob = async (jobId: string) => {
    await window.fileForge?.cancelConversion(jobId);
  };

  const handleRepeatOperation = async (record: HistoryRecord) => {
    if (!window.fileForge) return;
    let parsedOptions: Record<string, unknown> | undefined;
    if (record.settingsJson) {
      try {
        parsedOptions = JSON.parse(record.settingsJson) as Record<string, unknown>;
      } catch {
        parsedOptions = undefined;
      }
    }
    const fileItem: FileItem = {
      id: `repeat_${Date.now()}`,
      name: record.inputFileName,
      path: record.inputPath,
      size: record.originalSizeBytes,
      extension: record.sourceFormat,
      lastModified: Date.now(),
      status: 'processing'
    };
    const jobId = await runSingleConversion(fileItem, record.targetFormat, parsedOptions);
    if (jobId) {
      setNotification({
        message: `Repeating ${record.operationName} on ${record.inputFileName}...`,
        type: 'info'
      });
    }
  };

  const handleStartConversion = async (
    targetFormatOverride?: string,
    options?: Record<string, unknown>
  ): Promise<string | null> => {
    if (files.length === 0) return null;

    setNotification({
      message: `Starting local processing of ${files.length} file(s)...`,
      type: 'info'
    });

    // Combined multi-input operations (e.g., images_to_pdf, multi-file archive)
    if (Array.isArray(options?.inputPaths) && options.inputPaths.length > 0) {
      const targetFormat = targetFormatOverride || 'pdf';
      return await runSingleConversion(files[0], targetFormat, options);
    }

    let lastJobId: string | null = null;
    for (const file of files) {
      const targetFormat = targetFormatOverride || (file.extension === 'pdf' ? 'docx' : 'pdf');
      lastJobId = await runSingleConversion(file, targetFormat, options);
    }
    return lastJobId;
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 overflow-hidden font-sans">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5 focus:rounded-lg focus:bg-indigo-600 focus:text-white focus:text-xs focus:font-bold"
      >
        Skip to main content
      </a>
      <Sidebar activeModule={activeModule} onSelectModule={setActiveModule} appVersion={systemStats?.appVersion} />

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Header
          activeModule={activeModule}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectFiles={handleSelectFiles}
          stats={systemStats}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onOpenSettings={() => setActiveModule('settings')}
          onOpenHistory={() => setActiveModule('history')}
        />

        {notification && (
          <div
            role="status"
            aria-live="polite"
            className={`px-6 py-2.5 text-xs font-semibold flex items-center justify-between transition-all ${
              notification.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-b border-rose-200'
                : notification.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border-b border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-b border-indigo-200'
            }`}
          >
            <span className="truncate pr-4">{notification.message}</span>
            <div className="flex items-center space-x-3 shrink-0">
              {notification.outputPath && notification.type === 'success' && (
                <>
                  <button
                    type="button"
                    onClick={() => window.fileForge?.openFile(notification.outputPath!)}
                    className="underline cursor-pointer"
                  >
                    Open Output
                  </button>
                  <button
                    type="button"
                    onClick={() => window.fileForge?.openPathInExplorer(notification.outputPath!)}
                    className="underline cursor-pointer"
                  >
                    Open Folder
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setNotification(null)}
                className="text-xs font-bold hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-6 md:p-8 focus:outline-none">
          {activeModule === 'home' ? (
            <Overview
              files={files}
              presets={presets}
              searchQuery={searchQuery}
              stats={systemStats}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              onClearAll={handleClearAll}
              onSelectFiles={handleSelectFiles}
              onConvert={(_src, dst) => {
                void handleStartConversion(dst);
              }}
              onSelectStudio={setActiveModule}
            />
          ) : activeModule === 'universal-converter' ? (
            <UniversalConverterView
              files={files}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              onClearAll={handleClearAll}
              onSelectFiles={handleSelectFiles}
              onConvert={(targetFmt, opts) => handleStartConversion(targetFmt, opts)}
              onViewHistory={() => setActiveModule('history')}
            />
          ) : activeModule === 'batch' ? (
            <BatchProcessingView files={files} onSelectFiles={handleSelectFiles} />
          ) : activeModule === 'pdf-tools' ? (
            <PDFStudioView
              files={files}
              onSelectFiles={handleSelectFiles}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              onRunOperation={runSingleConversion}
              onCancelJob={handleCancelJob}
              activeJobProgress={activeJobProgress}
            />
          ) : activeModule === 'image-enhancer' ? (
            <ImageEnhancerView
              files={files}
              onSelectFiles={handleSelectFiles}
              onBatchEnhance={async (imageFiles, opts) => {
                let lastId: string | null = null;
                for (const img of imageFiles) {
                  lastId = await runSingleConversion(img, 'enhance', opts);
                }
                return lastId;
              }}
              onCancelJob={handleCancelJob}
              activeJobProgress={activeJobProgress}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'developer-tools' ? (
            <DeveloperStudioView
              files={files}
              onSelectFiles={handleSelectFiles}
              onRunConversion={runSingleConversion}
            />
          ) : activeModule === 'security' ? (
            <SecurityStudioView
              files={files}
              onSelectFiles={handleSelectFiles}
              onRunOperation={runSingleConversion}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'file-manager' ? (
            <SmartFileManagerView onNotify={(message, type) => setNotification({ message, type })} />
          ) : activeModule === 'automation' ? (
            <AutomationView
              files={files}
              onSelectFiles={handleSelectFiles}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'ai-studio' ? (
            <OfflineAIStudioView
              files={files}
              onSelectFiles={handleSelectFiles}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'ocr-studio' ? (
            <OCRStudioView
              files={files}
              onSelectFiles={handleSelectFiles}
              onRemoveFile={handleRemoveFile}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'settings' ? (
            <SettingsView
              defaultOutputDir={systemStats?.defaultOutputDir}
              theme={theme}
              onThemeChange={handleThemeChange}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'history' ? (
            <HistoryView
              onRepeatOperation={handleRepeatOperation}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'about' ? (
            <AboutView onNotify={(message, type) => setNotification({ message, type })} />
          ) : (
            <GenericStudioView
              moduleId={activeModule}
              files={files}
              onBack={() => setActiveModule('home')}
              onSelectFiles={handleSelectFiles}
              onRemoveFile={handleRemoveFile}
              onStartConversion={handleStartConversion}
              onCancelJob={handleCancelJob}
              activeJobProgress={activeJobProgress}
            />
          )}
        </main>

        {showShortcutsModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-sm font-black text-slate-900">Keyboard Shortcuts</h2>
                <button
                  type="button"
                  onClick={() => setShowShortcutsModal(false)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Close (Esc)
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="font-mono font-bold text-indigo-700">Ctrl + O</div><div className="text-slate-600">Select input files</div>
                <div className="font-mono font-bold text-indigo-700">Ctrl + H</div><div className="text-slate-600">Activity History</div>
                <div className="font-mono font-bold text-indigo-700">Ctrl + Shift + A</div><div className="text-slate-600">Automation Studio</div>
                <div className="font-mono font-bold text-indigo-700">Ctrl + Shift + S</div><div className="text-slate-600">Security & Privacy</div>
                <div className="font-mono font-bold text-indigo-700">Ctrl + ,</div><div className="text-slate-600">Settings</div>
                <div className="font-mono font-bold text-indigo-700">Ctrl + 1..5</div><div className="text-slate-600">Quick studio switch</div>
                <div className="font-mono font-bold text-indigo-700">Ctrl + /</div><div className="text-slate-600">Toggle this dialog</div>
              </div>
            </div>
          </div>
        )}

        <StatusBar stats={systemStats} fileCount={files.length} />
      </div>
    </div>
  );
};

export default App;
