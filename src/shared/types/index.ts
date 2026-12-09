export type ModuleId =
  | 'home'
  | 'universal-converter'
  | 'batch'
  | 'documents'
  | 'pdf-tools'
  | 'images'
  | 'image-enhancer'
  | 'videos'
  | 'audio'
  | 'archives'
  | 'developer-tools'
  | 'ai-studio'
  | 'ocr-studio'
  | 'student-studio'
  | 'security'
  | 'automation'
  | 'file-manager'
  | 'presets'
  | 'history'
  | 'settings'
  | 'about';

export interface FileItem {
  id: string;
  name: string;
  path: string;
  size: number;
  extension: string;
  mimeType?: string;
  lastModified: number;
  status: 'idle' | 'processing' | 'completed' | 'failed';
  progress?: number;
  targetFormat?: string;
  errorMessage?: string;
  outputPath?: string;
}

export interface SystemStats {
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalMemoryBytes: number;
  freeMemoryBytes: number;
  memoryUsagePercent: number;
  isOffline: boolean;
  defaultOutputDir?: string;
  appVersion?: string;
}

export interface EngineInfo {
  id: string;
  name: string;
  category: string;
  supportedInputFormats: string[];
  supportedOutputFormats: string[];
  isAvailable: boolean;
  version?: string;
  dependencyStatus: 'ready' | 'missing' | 'optional_missing';
  dependencyMessage?: string;
}

export interface ConversionJob {
  id: string;
  inputFile: FileItem;
  targetFormat: string;
  options?: Record<string, unknown>;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  status: 'queued' | 'running' | 'success' | 'failed' | 'cancelled';
  progress: number;
  outputPath?: string;
  error?: string;
}

export interface PresetItem {
  id: string;
  name: string;
  category: 'student' | 'government' | 'job' | 'social' | 'custom';
  description: string;
  targetFormat: string;
  maxFileSizeKB?: number;
  dimensions?: { width: number; height: number };
  dpi?: number;
}

export type HistoryStatus = 'success' | 'failed' | 'cancelled';

export interface HistoryRecord {
  id: string;
  operationName: string;
  inputFileName: string;
  inputPath: string;
  outputFileName: string;
  outputPath: string;
  engineId: string;
  sourceFormat: string;
  targetFormat: string;
  originalSizeBytes: number;
  outputSizeBytes: number;
  storageSavedBytes: number;
  durationMs: number;
  startedAt: number;
  completedAt: number;
  createdAt: number;
  settingsJson?: string;
  appVersion?: string;
  status: HistoryStatus;
  errorMessage?: string;
}

export interface HistoryQueryOptions {
  search?: string;
  operation?: string;
  format?: string;
  status?: 'all' | HistoryStatus;
  dateRange?: 'all' | 'today' | '7d' | '30d' | 'custom';
  startDate?: number;
  endDate?: number;
  sortBy?: 'newest' | 'oldest' | 'size_desc' | 'saved_desc' | 'duration_desc' | 'name_asc';
  limit?: number;
}

export interface ToolUsageStat {
  operationName: string;
  engineId: string;
  count: number;
  successCount: number;
}

export interface DailyActivityPoint {
  date: string;
  count: number;
  successCount: number;
  failedCount: number;
}

export interface HistoryStats {
  totalOperations: number;
  successfulOperations: number;
  failedOperations: number;
  cancelledOperations: number;
  filesConverted: number;
  filesEnhanced: number;
  totalInputBytes: number;
  totalOutputBytes: number;
  storageSavedBytes: number;
  avgDurationMs: number;
  dailyCount: number;
  weeklyCount: number;
  monthlyCount: number;
  frequentlyUsedTools: ToolUsageStat[];
  dailySeries: DailyActivityPoint[];
}

export type PerformanceMode = 'low' | 'balanced' | 'high';

export interface AppSettings {
  historyTrackingEnabled: boolean;
  historyRetentionDays: number; // 0 = keep forever
  defaultOutputDir?: string;
  theme?: 'light' | 'dark';
  startWithSystem?: boolean;
  minimizeToTray?: boolean;
  desktopNotificationsEnabled?: boolean;
  checkForUpdates?: boolean;
  showResourceUsage?: boolean;
  language?: string;
  performanceMode?: PerformanceMode;
  maxConcurrency?: number;
  preferGpu?: boolean;
}

export interface HardwareProfileInfo {
  cpuModel: string;
  cpuCores: number;
  totalMemoryMB: number;
  freeMemoryMB: number;
  processRssMB: number;
  recommendedMode: PerformanceMode;
  activeMode: PerformanceMode;
  effectiveConcurrency: number;
  previewMaxDimension: number;
  tileSizePx: number;
  gpuSupported: boolean;
  gpuDetails: string;
}

export interface PluginDescriptor {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  supportedInputFormats: string[];
  supportedOutputFormats: string[];
  source: 'builtin' | 'user-plugin';
  enabled: boolean;
}

export interface DiagnosticReport {
  generatedAt: string;
  appVersion: string;
  platform: string;
  nodeVersion: string;
  electronVersion: string;
  pythonVersion: string;
  storagePaths: {
    userDataDir: string;
    dbFilePath: string;
    logsDir: string;
    tempDir: string;
    modelsDir: string;
  };
  historyTotalRecords: number;
  performanceProfile: HardwareProfileInfo;
  engines: Array<{
    id: string;
    name: string;
    available: boolean;
    status: string;
    message?: string;
  }>;
}

export type WorkflowStepType =
  | 'convert'
  | 'pdf_merge'
  | 'pdf_compress'
  | 'image_compress'
  | 'image_enhance'
  | 'rename'
  | 'organize'
  | 'encrypt';

export interface WorkflowStep {
  id: string;
  type: WorkflowStepType;
  label: string;
  enabled: boolean;
  config: Record<string, unknown>;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  isPreset?: boolean;
  watchEnabled: boolean;
  watchFolder?: string;
  watchExtensions?: string[];
  outputFolder?: string;
  scheduleEnabled: boolean;
  scheduleIntervalMinutes: number;
  notifyOnComplete: boolean;
  steps: WorkflowStep[];
  createdAt: number;
  updatedAt: number;
  lastRunAt?: number;
}

export interface AutomationTask {
  id: string;
  workflowId: string;
  workflowName: string;
  trigger: 'manual' | 'watcher' | 'scheduled';
  inputFiles: string[];
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  currentStep?: string;
  outputPaths: string[];
  error?: string;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface PdfInfoResult {
  success: boolean;
  pageCount?: number;
  isEncrypted?: boolean;
  metadata?: Record<string, string>;
  previews?: Array<{ page: number; dataUrl: string; width: number; height: number }>;
  error?: string;
}

export interface ArchiveEntryInfo {
  name: string;
  size: number;
  compressedSize: number;
  isDir: boolean;
}

export interface DevUtilityResult {
  success: boolean;
  valid?: boolean;
  output?: string;
  matchedAlgorithm?: string | null;
  hashes?: { file: string; size_bytes: number; sha256: string; sha512: string; md5: string };
  error?: string;
}

export interface EnhancePreviewResult {
  success: boolean;
  originalDataUrl?: string;
  enhancedDataUrl?: string;
  originalWidth?: number;
  originalHeight?: number;
  enhancedWidth?: number;
  enhancedHeight?: number;
  estimatedBytes?: number;
  usedEngine?: string;
  error?: string;
}

export interface AIModelInfoDTO {
  id: string;
  name: string;
  task: string;
  filename: string;
  sizeMB: number;
  installed: boolean;
  installedSizeBytes: number;
  sha256Verified: boolean;
  cpuCompatible: boolean;
  gpuCompatible: boolean;
  license: string;
  description: string;
  downloadUrl?: string;
}

export interface FileForgeAPI {
  getSystemStats: () => Promise<SystemStats>;
  selectFiles: (options?: { allowMultiple?: boolean; filters?: { name: string; extensions: string[] }[] }) => Promise<FileItem[]>;
  selectOutputFolder: () => Promise<string | null>;
  openPathInExplorer: (targetPath: string) => Promise<boolean>;
  openFile: (targetPath: string) => Promise<{ success: boolean; error?: string }>;
  getEngines: () => Promise<EngineInfo[]>;
  getPresets: () => Promise<PresetItem[]>;
  getHistory: (query?: HistoryQueryOptions) => Promise<HistoryRecord[]>;
  getHistoryStats: () => Promise<HistoryStats>;
  deleteHistoryRecord: (id: string) => Promise<boolean>;
  deleteHistoryRecords: (ids: string[]) => Promise<number>;
  clearHistory: () => Promise<boolean>;
  exportHistory: (format: 'csv' | 'json', query?: HistoryQueryOptions) => Promise<{ success: boolean; filePath?: string; count?: number; error?: string }>;
  backupHistory: () => Promise<{ success: boolean; filePath?: string; count?: number; error?: string }>;
  restoreHistory: () => Promise<{ success: boolean; importedCount?: number; totalInBackup?: number; error?: string }>;
  getSettings: () => Promise<AppSettings>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  startConversion: (job: { file: FileItem; targetFormat: string; options?: Record<string, unknown> }) => Promise<{ success: boolean; jobId: string; error?: string }>;
  cancelConversion: (jobId: string) => Promise<boolean>;
  onConversionProgress: (callback: (data: { jobId: string; progress: number; status: string; error?: string; outputPath?: string; outputFiles?: string[]; cancelled?: boolean }) => void) => () => void;
  getPdfInfo: (filePath: string, maxPages?: number) => Promise<PdfInfoResult>;
  listArchive: (filePath: string) => Promise<{ success: boolean; entries?: ArchiveEntryInfo[]; error?: string }>;
  runDevUtility: (action: string, content: string, extra?: string) => Promise<DevUtilityResult>;
  checkOutputExists: (targetPath: string) => Promise<boolean>;
  enhancePreview: (filePath: string, options: Record<string, unknown>) => Promise<EnhancePreviewResult>;
  enhanceSaveAs: (filePath: string, options: Record<string, unknown>) => Promise<{ success: boolean; outputPath?: string; outputSize?: number; error?: string }>;
  getEnhanceHardware: () => Promise<{ success: boolean; opencvVersion?: string; cpuCores?: number; openclAvailable?: boolean; cudaAvailable?: boolean }>;
  getAIModels: () => Promise<{ models: AIModelInfoDTO[]; totalStorageBytes: number; modelsDir: string }>;
  importAIModel: (targetModelId?: string) => Promise<{ success: boolean; model?: AIModelInfoDTO; error?: string }>;
  downloadAIModel: (modelId: string) => Promise<{ success: boolean; model?: AIModelInfoDTO; error?: string }>;
  deleteAIModel: (modelId: string) => Promise<boolean>;
  compareFileHashes: (fileA: string, fileB?: string, expectedHash?: string) => Promise<{ success: boolean; match?: boolean; hashA?: string; hashB?: string; error?: string }>;
  findDuplicateFiles: (rootDir: string) => Promise<{ success: boolean; totalScanned?: number; wastedBytes?: number; groups?: Array<{ hash: string; sizeBytes: number; files: string[] }>; error?: string }>;
  findDuplicateImages: (rootDir: string, maxDistance?: number) => Promise<{ success: boolean; totalImages?: number; groups?: Array<{ dhash: string; files: Array<{ path: string; sizeBytes: number }> }>; error?: string }>;
  analyzeStorage: (rootDir: string) => Promise<{ success: boolean; totalFiles?: number; totalBytes?: number; categories?: Array<{ category: string; count: number; sizeBytes: number }>; largestFiles?: Array<{ name: string; path: string; sizeBytes: number; category: string }>; error?: string }>;
  bulkRenameFiles: (rootDir: string, options: Record<string, unknown>) => Promise<{ success: boolean; dryRun?: boolean; plannedCount?: number; renamedCount?: number; plan?: Array<{ oldName: string; newName: string; oldPath: string; newPath: string }>; error?: string }>;
  organizeFolder: (rootDir: string, mode: 'by_type' | 'by_date', dryRun: boolean) => Promise<{ success: boolean; dryRun?: boolean; plannedCount?: number; movedCount?: number; plan?: Array<{ fileName: string; targetFolder: string; fromPath: string; toPath: string }>; error?: string }>;
  deleteFilesConfirmed: (paths: string[], confirmed: boolean) => Promise<{ deletedCount: number; errors: string[] }>;
  openExternalUrl: (url: string) => Promise<void>;
  getWorkflows: () => Promise<WorkflowDefinition[]>;
  saveWorkflow: (workflow: WorkflowDefinition) => Promise<WorkflowDefinition>;
  deleteWorkflow: (id: string) => Promise<boolean>;
  runWorkflow: (workflowId: string, inputFiles?: string[]) => Promise<{ success: boolean; task?: AutomationTask; error?: string }>;
  getAutomationQueue: () => Promise<{ tasks: AutomationTask[]; watchersPaused: boolean; activeWatchCount: number }>;
  cancelAutomationTask: (taskId: string) => Promise<boolean>;
  retryAutomationTask: (taskId: string) => Promise<{ success: boolean; task?: AutomationTask; error?: string }>;
  clearCompletedAutomationTasks: () => Promise<number>;
  toggleWatchersPaused: (paused: boolean) => Promise<{ paused: boolean; activeWatchCount: number }>;
  onAutomationTaskEvent: (callback: (payload: { tasks: AutomationTask[]; watchersPaused: boolean; activeWatchCount: number }) => void) => () => void;
  probeOcrBackends: () => Promise<{
    success: boolean;
    tesseract?: boolean;
    easyocrLocal?: boolean;
    windowsOcr?: boolean;
    windowsLanguages?: string[];
    preferredBackend?: string;
  }>;
  runOcr: (options: {
    filePath: string;
    mode: 'extract' | 'searchable_pdf';
    language?: string;
    exportFormat?: 'txt' | 'docx';
    outputPath?: string;
  }) => Promise<{
    success: boolean;
    text?: string;
    pages?: Array<{ page: number; text: string; confidence: number; wordCount: number }>;
    avgConfidence?: number;
    backend?: string;
    outputPath?: string;
    outputSize?: number;
    error?: string;
  }>;
  runDocAssistant: (options: {
    action: 'index_status' | 'ask' | 'summarize' | 'key_points' | 'study_notes' | 'generate_qa' | 'search';
    filePath: string;
    query?: string;
  }) => Promise<{
    success: boolean;
    action?: string;
    answer?: string;
    citations?: number[];
    excerpts?: Array<{ page: number; text: string }>;
    matches?: Array<{ page: number; snippet: string }>;
    engine?: string;
    disclaimer?: string;
    pageCount?: number;
    chunkCount?: number;
    vocabSize?: number;
    error?: string;
  }>;
  probeTranscribe: () => Promise<{
    success: boolean;
    models?: Array<{ name: string; path: string; sizeBytes: number }>;
    ffmpegAvailable?: boolean;
  }>;
  runTranscribe: (options: {
    filePath: string;
    format: 'srt' | 'vtt' | 'txt';
    modelName?: string;
    language?: string;
    outputPath?: string;
  }) => Promise<{
    success: boolean;
    outputPath?: string;
    outputSize?: number;
    modelUsed?: string;
    languageDetected?: string;
    text?: string;
    segments?: Array<{ start: number; end: number; text: string }>;
    formattedOutput?: string;
    error?: string;
  }>;
  getPerformanceProfile: () => Promise<HardwareProfileInfo>;
  getRegisteredPlugins: () => Promise<{ plugins: PluginDescriptor[]; pluginsDir: string }>;
  getDiagnosticReport: () => Promise<DiagnosticReport>;
  exportDiagnosticReport: () => Promise<{ success: boolean; filePath?: string; error?: string }>;
  checkForUpdates: () => Promise<{
    success: boolean;
    currentVersion: string;
    latestVersion?: string;
    updateAvailable?: boolean;
    releaseUrl?: string;
    error?: string;
  }>;
  getPathForFile?: (file: File) => string;
}

declare global {
  interface Window {
    fileForge: FileForgeAPI;
  }
}
