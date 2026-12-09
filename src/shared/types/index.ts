export type ModuleId =
  | 'home'
  | 'universal-converter'
  | 'documents'
  | 'pdf-tools'
  | 'images'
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

export interface AppSettings {
  historyTrackingEnabled: boolean;
  historyRetentionDays: number; // 0 = keep forever
  defaultOutputDir?: string;
  theme?: 'light' | 'dark';
  startWithSystem?: boolean;
  checkForUpdates?: boolean;
  showResourceUsage?: boolean;
  language?: string;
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
  onConversionProgress: (callback: (data: { jobId: string; progress: number; status: string; error?: string; outputPath?: string }) => void) => () => void;
  openExternalUrl: (url: string) => Promise<void>;
  getPathForFile?: (file: File) => string;
}

declare global {
  interface Window {
    fileForge: FileForgeAPI;
  }
}
