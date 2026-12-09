import { contextBridge, ipcRenderer, IpcRendererEvent, webUtils } from 'electron';
import type { AppSettings, AutomationTask, FileForgeAPI, HistoryQueryOptions, WorkflowDefinition } from '../shared/types';

// Inlined IPC channel names to ensure zero external chunk dependencies in preload
const IPC_CHANNELS = {
  GET_SYSTEM_STATS: 'fileforge:get-system-stats',
  SELECT_FILES: 'fileforge:select-files',
  SELECT_OUTPUT_FOLDER: 'fileforge:select-output-folder',
  OPEN_PATH_IN_EXPLORER: 'fileforge:open-path-in-explorer',
  OPEN_FILE: 'fileforge:open-file',
  GET_ENGINES: 'fileforge:get-engines',
  GET_PRESETS: 'fileforge:get-presets',
  GET_HISTORY: 'fileforge:get-history',
  GET_HISTORY_STATS: 'fileforge:get-history-stats',
  DELETE_HISTORY_RECORD: 'fileforge:delete-history-record',
  DELETE_HISTORY_RECORDS: 'fileforge:delete-history-records',
  CLEAR_HISTORY: 'fileforge:clear-history',
  EXPORT_HISTORY: 'fileforge:export-history',
  BACKUP_HISTORY: 'fileforge:backup-history',
  RESTORE_HISTORY: 'fileforge:restore-history',
  GET_SETTINGS: 'fileforge:get-settings',
  UPDATE_SETTINGS: 'fileforge:update-settings',
  START_CONVERSION: 'fileforge:start-conversion',
  CANCEL_CONVERSION: 'fileforge:cancel-conversion',
  CONVERSION_PROGRESS: 'fileforge:conversion-progress',
  GET_PDF_INFO: 'fileforge:get-pdf-info',
  LIST_ARCHIVE: 'fileforge:list-archive',
  RUN_DEV_UTILITY: 'fileforge:run-dev-utility',
  CHECK_OUTPUT_EXISTS: 'fileforge:check-output-exists',
  ENHANCE_PREVIEW: 'fileforge:enhance-preview',
  ENHANCE_SAVE_AS: 'fileforge:enhance-save-as',
  ENHANCE_HARDWARE: 'fileforge:enhance-hardware',
  GET_AI_MODELS: 'fileforge:get-ai-models',
  IMPORT_AI_MODEL: 'fileforge:import-ai-model',
  DOWNLOAD_AI_MODEL: 'fileforge:download-ai-model',
  DELETE_AI_MODEL: 'fileforge:delete-ai-model',
  SECURITY_HASH_COMPARE: 'fileforge:security-hash-compare',
  FM_SCAN_DUPLICATES: 'fileforge:fm-scan-duplicates',
  FM_SCAN_DUPLICATE_IMAGES: 'fileforge:fm-scan-duplicate-images',
  FM_ANALYZE_STORAGE: 'fileforge:fm-analyze-storage',
  FM_BULK_RENAME: 'fileforge:fm-bulk-rename',
  FM_ORGANIZE_FOLDER: 'fileforge:fm-organize-folder',
  FM_DELETE_FILES: 'fileforge:fm-delete-files',
  OPEN_EXTERNAL_URL: 'fileforge:open-external-url',
  AUTOMATION_GET_WORKFLOWS: 'fileforge:automation-get-workflows',
  AUTOMATION_SAVE_WORKFLOW: 'fileforge:automation-save-workflow',
  AUTOMATION_DELETE_WORKFLOW: 'fileforge:automation-delete-workflow',
  AUTOMATION_RUN_WORKFLOW: 'fileforge:automation-run-workflow',
  AUTOMATION_GET_QUEUE: 'fileforge:automation-get-queue',
  AUTOMATION_CANCEL_TASK: 'fileforge:automation-cancel-task',
  AUTOMATION_RETRY_TASK: 'fileforge:automation-retry-task',
  AUTOMATION_CLEAR_COMPLETED: 'fileforge:automation-clear-completed',
  AUTOMATION_TOGGLE_WATCHERS_PAUSED: 'fileforge:automation-toggle-watchers-paused',
  AUTOMATION_TASK_EVENT: 'fileforge:automation-task-event',
  AI_OCR_PROBE: 'fileforge:ai-ocr-probe',
  AI_OCR_RUN: 'fileforge:ai-ocr-run',
  AI_DOC_ASSISTANT: 'fileforge:ai-doc-assistant',
  AI_TRANSCRIBE_PROBE: 'fileforge:ai-transcribe-probe',
  AI_TRANSCRIBE_RUN: 'fileforge:ai-transcribe-run',
  PERF_GET_PROFILE: 'fileforge:perf-get-profile',
  PLUGINS_LIST: 'fileforge:plugins-list',
  DIAGNOSTICS_GET: 'fileforge:diagnostics-get',
  DIAGNOSTICS_EXPORT: 'fileforge:diagnostics-export',
  UPDATE_CHECK: 'fileforge:update-check'
} as const;

const api: FileForgeAPI = {
  getSystemStats: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SYSTEM_STATS),
  selectFiles: (options) => ipcRenderer.invoke(IPC_CHANNELS.SELECT_FILES, options),
  selectOutputFolder: () => ipcRenderer.invoke(IPC_CHANNELS.SELECT_OUTPUT_FOLDER),
  openPathInExplorer: (targetPath) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_PATH_IN_EXPLORER, targetPath),
  openFile: (targetPath) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_FILE, targetPath),
  getEngines: () => ipcRenderer.invoke(IPC_CHANNELS.GET_ENGINES),
  getPresets: () => ipcRenderer.invoke(IPC_CHANNELS.GET_PRESETS),
  getHistory: (query?: HistoryQueryOptions) => ipcRenderer.invoke(IPC_CHANNELS.GET_HISTORY, query),
  getHistoryStats: () => ipcRenderer.invoke(IPC_CHANNELS.GET_HISTORY_STATS),
  deleteHistoryRecord: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_HISTORY_RECORD, id),
  deleteHistoryRecords: (ids: string[]) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_HISTORY_RECORDS, ids),
  clearHistory: () => ipcRenderer.invoke(IPC_CHANNELS.CLEAR_HISTORY),
  exportHistory: (format: 'csv' | 'json', query?: HistoryQueryOptions) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_HISTORY, format, query),
  backupHistory: () => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_HISTORY),
  restoreHistory: () => ipcRenderer.invoke(IPC_CHANNELS.RESTORE_HISTORY),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTINGS),
  updateSettings: (partial: Partial<AppSettings>) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_SETTINGS, partial),
  startConversion: (payload) => ipcRenderer.invoke(IPC_CHANNELS.START_CONVERSION, payload),
  cancelConversion: (jobId) => ipcRenderer.invoke(IPC_CHANNELS.CANCEL_CONVERSION, jobId),
  onConversionProgress: (callback) => {
    const handler = (
      _event: IpcRendererEvent,
      data: { jobId: string; progress: number; status: string; error?: string; outputPath?: string; outputFiles?: string[]; cancelled?: boolean }
    ) => {
      callback(data);
    };
    ipcRenderer.on(IPC_CHANNELS.CONVERSION_PROGRESS, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.CONVERSION_PROGRESS, handler);
    };
  },
  getPdfInfo: (filePath: string, maxPages?: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.GET_PDF_INFO, filePath, maxPages),
  listArchive: (filePath: string) => ipcRenderer.invoke(IPC_CHANNELS.LIST_ARCHIVE, filePath),
  runDevUtility: (action: string, content: string, extra?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.RUN_DEV_UTILITY, action, content, extra),
  checkOutputExists: (targetPath: string) => ipcRenderer.invoke(IPC_CHANNELS.CHECK_OUTPUT_EXISTS, targetPath),
  enhancePreview: (filePath: string, options: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.ENHANCE_PREVIEW, filePath, options),
  enhanceSaveAs: (filePath: string, options: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.ENHANCE_SAVE_AS, filePath, options),
  getEnhanceHardware: () => ipcRenderer.invoke(IPC_CHANNELS.ENHANCE_HARDWARE),
  getAIModels: () => ipcRenderer.invoke(IPC_CHANNELS.GET_AI_MODELS),
  importAIModel: (targetModelId?: string) => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_AI_MODEL, targetModelId),
  downloadAIModel: (modelId: string) => ipcRenderer.invoke(IPC_CHANNELS.DOWNLOAD_AI_MODEL, modelId),
  deleteAIModel: (modelId: string) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_AI_MODEL, modelId),
  compareFileHashes: (fileA: string, fileB?: string, expectedHash?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SECURITY_HASH_COMPARE, fileA, fileB, expectedHash),
  findDuplicateFiles: (rootDir: string) => ipcRenderer.invoke(IPC_CHANNELS.FM_SCAN_DUPLICATES, rootDir),
  findDuplicateImages: (rootDir: string, maxDistance?: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.FM_SCAN_DUPLICATE_IMAGES, rootDir, maxDistance),
  analyzeStorage: (rootDir: string) => ipcRenderer.invoke(IPC_CHANNELS.FM_ANALYZE_STORAGE, rootDir),
  bulkRenameFiles: (rootDir: string, options: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.FM_BULK_RENAME, rootDir, options),
  organizeFolder: (rootDir: string, mode: 'by_type' | 'by_date', dryRun: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.FM_ORGANIZE_FOLDER, rootDir, mode, dryRun),
  deleteFilesConfirmed: (paths: string[], confirmed: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.FM_DELETE_FILES, paths, confirmed),
  openExternalUrl: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.OPEN_EXTERNAL_URL, url),
  getWorkflows: () => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_GET_WORKFLOWS),
  saveWorkflow: (workflow: WorkflowDefinition) =>
    ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_SAVE_WORKFLOW, workflow),
  deleteWorkflow: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_DELETE_WORKFLOW, id),
  runWorkflow: (workflowId: string, inputFiles?: string[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_RUN_WORKFLOW, workflowId, inputFiles),
  getAutomationQueue: () => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_GET_QUEUE),
  cancelAutomationTask: (taskId: string) => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_CANCEL_TASK, taskId),
  retryAutomationTask: (taskId: string) => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_RETRY_TASK, taskId),
  clearCompletedAutomationTasks: () => ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_CLEAR_COMPLETED),
  toggleWatchersPaused: (paused: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.AUTOMATION_TOGGLE_WATCHERS_PAUSED, paused),
  onAutomationTaskEvent: (
    callback: (payload: { tasks: AutomationTask[]; watchersPaused: boolean; activeWatchCount: number }) => void
  ) => {
    const handler = (
      _event: IpcRendererEvent,
      payload: { tasks: AutomationTask[]; watchersPaused: boolean; activeWatchCount: number }
    ) => {
      callback(payload);
    };
    ipcRenderer.on(IPC_CHANNELS.AUTOMATION_TASK_EVENT, handler);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.AUTOMATION_TASK_EVENT, handler);
    };
  },
  probeOcrBackends: () => ipcRenderer.invoke(IPC_CHANNELS.AI_OCR_PROBE),
  runOcr: (options) => ipcRenderer.invoke(IPC_CHANNELS.AI_OCR_RUN, options),
  runDocAssistant: (options) => ipcRenderer.invoke(IPC_CHANNELS.AI_DOC_ASSISTANT, options),
  probeTranscribe: () => ipcRenderer.invoke(IPC_CHANNELS.AI_TRANSCRIBE_PROBE),
  runTranscribe: (options) => ipcRenderer.invoke(IPC_CHANNELS.AI_TRANSCRIBE_RUN, options),
  getPerformanceProfile: () => ipcRenderer.invoke(IPC_CHANNELS.PERF_GET_PROFILE),
  getRegisteredPlugins: () => ipcRenderer.invoke(IPC_CHANNELS.PLUGINS_LIST),
  getDiagnosticReport: () => ipcRenderer.invoke(IPC_CHANNELS.DIAGNOSTICS_GET),
  exportDiagnosticReport: () => ipcRenderer.invoke(IPC_CHANNELS.DIAGNOSTICS_EXPORT),
  checkForUpdates: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_CHECK),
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
