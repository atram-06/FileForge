import { contextBridge, ipcRenderer, IpcRendererEvent, webUtils } from 'electron';
import type { FileForgeAPI, FileItem } from '../shared/types';

// Inlined IPC channel names to ensure zero external chunk dependencies in preload
const IPC_CHANNELS = {
  GET_SYSTEM_STATS: 'fileforge:get-system-stats',
  SELECT_FILES: 'fileforge:select-files',
  SELECT_OUTPUT_FOLDER: 'fileforge:select-output-folder',
  OPEN_PATH_IN_EXPLORER: 'fileforge:open-path-in-explorer',
  GET_ENGINES: 'fileforge:get-engines',
  GET_PRESETS: 'fileforge:get-presets',
  GET_HISTORY: 'fileforge:get-history',
  CLEAR_HISTORY: 'fileforge:clear-history',
  START_CONVERSION: 'fileforge:start-conversion',
  CANCEL_CONVERSION: 'fileforge:cancel-conversion',
  CONVERSION_PROGRESS: 'fileforge:conversion-progress',
  OPEN_EXTERNAL_URL: 'fileforge:open-external-url'
} as const;

const api: FileForgeAPI = {
  getSystemStats: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SYSTEM_STATS),
  selectFiles: (options) => ipcRenderer.invoke(IPC_CHANNELS.SELECT_FILES, options),
  selectOutputFolder: () => ipcRenderer.invoke(IPC_CHANNELS.SELECT_OUTPUT_FOLDER),
  openPathInExplorer: (targetPath) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_PATH_IN_EXPLORER, targetPath),
  getEngines: () => ipcRenderer.invoke(IPC_CHANNELS.GET_ENGINES),
  getPresets: () => ipcRenderer.invoke(IPC_CHANNELS.GET_PRESETS),
  getHistory: () => ipcRenderer.invoke(IPC_CHANNELS.GET_HISTORY),
  clearHistory: () => ipcRenderer.invoke(IPC_CHANNELS.CLEAR_HISTORY),
  startConversion: (payload) => ipcRenderer.invoke(IPC_CHANNELS.START_CONVERSION, payload),
  cancelConversion: (jobId) => ipcRenderer.invoke(IPC_CHANNELS.CANCEL_CONVERSION, jobId),
  onConversionProgress: (callback) => {
    const handler = (
      _event: IpcRendererEvent,
      data: { jobId: string; progress: number; status: string; error?: string }
    ) => {
      callback(data);
    };
    ipcRenderer.on(IPC_CHANNELS.CONVERSION_PROGRESS, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.CONVERSION_PROGRESS, handler);
    };
  },
  openExternalUrl: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL_URL, url),
  getPathForFile: (file: File) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
    } catch {}
    return (file as { path?: string }).path || file.name;
  }
};

// Expose strictly typed and isolated API to renderer
try {
  contextBridge.exposeInMainWorld('fileForge', api);
  console.log('[Preload] Successfully exposed window.fileForge API');
} catch (err) {
  console.error('[Preload] Failed to expose window.fileForge:', err);
}
