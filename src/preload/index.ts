import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';
import { IPC_CHANNELS } from '../shared/constants';
import { FileForgeAPI, FileItem } from '../shared/types';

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
  openExternalUrl: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL_URL, url)
};

// Expose strictly typed and isolated API
contextBridge.exposeInMainWorld('fileForge', api);
