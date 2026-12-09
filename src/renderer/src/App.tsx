import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { StatusBar } from './components/layout/StatusBar';
import { Overview } from './components/dashboard/Overview';
import { UniversalConverterView } from './components/converter/UniversalConverterView';
import { GenericStudioView } from './components/studios/GenericStudioView';
import { OCRStudioView } from './components/studios/OCRStudioView';
import { SettingsView } from './components/settings/SettingsView';
import { HistoryView } from './components/history/HistoryView';
import { FileItem, HistoryRecord, ModuleId, PresetItem, SystemStats } from '@shared/types';
import { DEFAULT_PRESETS } from '@shared/constants';

export const App: React.FC = () => {
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [presets, setPresets] = useState<PresetItem[]>(DEFAULT_PRESETS);
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState<{ message: string; type: 'info' | 'success' | 'error' } | null>(null);

  // Load initial system stats and presets via IPC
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
      } else {
        // Fallback for standalone browser preview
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

    // Listen for conversion progress events
    if (window.fileForge?.onConversionProgress) {
      const unsubscribe = window.fileForge.onConversionProgress((data) => {
        setNotification({
          message: `${data.status} (${data.progress}%)`,
          type: data.error ? 'error' : data.progress === 100 ? 'success' : 'info'
        });
      });
      return () => unsubscribe();
    }
  }, []);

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
    } else {
      // Browser input fallback
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.onchange = (e) => {
        const target = e.target as HTMLInputElement;
        if (target.files) {
          const newFiles: FileItem[] = [];
          for (let i = 0; i < target.files.length; i++) {
            const f = target.files[i];
            const ext = f.name.includes('.') ? f.name.split('.').pop()?.toLowerCase() || '' : '';
            newFiles.push({
              id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              name: f.name,
              path: f.name,
              size: f.size,
              extension: ext,
              mimeType: f.type,
              lastModified: f.lastModified,
              status: 'idle'
            });
          }
          setFiles((prev) => [...prev, ...newFiles]);
        }
      };
      input.click();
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
    const resp = await window.fileForge.startConversion({
      file: fileItem,
      targetFormat: record.targetFormat,
      options: parsedOptions
    });
    setNotification({
      message: resp.success
        ? `Repeating ${record.operationName} on ${record.inputFileName}...`
        : resp.error || 'Could not repeat operation.',
      type: resp.success ? 'info' : 'error'
    });
  };

  const handleStartConversion = async (targetFormatOverride?: string) => {
    if (files.length === 0) return;

    if (window.fileForge) {
      setNotification({
        message: `Starting local conversion of ${files.length} file(s)...`,
        type: 'info'
      });

      for (const file of files) {
        const targetFormat = targetFormatOverride || (file.extension === 'pdf' ? 'docx' : 'pdf');
        try {
          const resp = await window.fileForge.startConversion({
            file,
            targetFormat
          });
          if (!resp.success && (resp as { error?: string }).error) {
            setNotification({
              message: (resp as { error?: string }).error || 'Conversion failed',
              type: 'error'
            });
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          setNotification({
            message: `Error converting ${file.name}: ${msg}`,
            type: 'error'
          });
        }
      }
    } else {
      setNotification({
        message: 'Offline native bridge not connected. Please restart FileForge.',
        type: 'error'
      });
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800 overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      <Sidebar activeModule={activeModule} onSelectModule={setActiveModule} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <Header
          activeModule={activeModule}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectFiles={handleSelectFiles}
          stats={systemStats}
          onOpenSettings={() => setActiveModule('settings')}
        />

        {/* Notification Toast */}
        {notification && (
          <div
            className={`px-6 py-2.5 text-xs font-semibold flex items-center justify-between transition-all ${
              notification.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-b border-rose-200'
                : notification.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border-b border-emerald-200'
                : 'bg-indigo-50 text-indigo-700 border-b border-indigo-200'
            }`}
          >
            <span>{notification.message}</span>
            <button
              onClick={() => setNotification(null)}
              className="text-xs font-bold hover:underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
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
              onConvert={(_src, dst) => handleStartConversion(dst)}
              onSelectStudio={setActiveModule}
            />
          ) : activeModule === 'universal-converter' ? (
            <UniversalConverterView
              files={files}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              onClearAll={handleClearAll}
              onSelectFiles={handleSelectFiles}
              onConvert={(targetFmt) => handleStartConversion(targetFmt)}
              onViewHistory={() => setActiveModule('history')}
            />
          ) : activeModule === 'ocr-studio' ? (
            <OCRStudioView
              files={files}
              onSelectFiles={handleSelectFiles}
              onRemoveFile={handleRemoveFile}
              onStartOCR={(_options) => handleStartConversion('txt')}
            />
          ) : activeModule === 'settings' ? (
            <SettingsView
              defaultOutputDir={systemStats?.defaultOutputDir}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : activeModule === 'history' ? (
            <HistoryView
              onRepeatOperation={handleRepeatOperation}
              onNotify={(message, type) => setNotification({ message, type })}
            />
          ) : (
            <GenericStudioView
              moduleId={activeModule}
              files={files}
              onBack={() => setActiveModule('home')}
              onSelectFiles={handleSelectFiles}
              onRemoveFile={handleRemoveFile}
              onStartConversion={(targetFmt) => handleStartConversion(targetFmt)}
            />
          )}
        </main>

        {/* Bottom Status Bar */}
        <StatusBar stats={systemStats} fileCount={files.length} />
      </div>
    </div>
  );
};

export default App;
