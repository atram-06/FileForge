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

export interface HistoryRecord {
  id: string;
  inputFileName: string;
  inputPath: string;
  outputFileName: string;
  outputPath: string;
  engineId: string;
  sourceFormat: string;
  targetFormat: string;
  originalSizeBytes: number;
  outputSizeBytes: number;
  durationMs: number;
  createdAt: number;
  status: 'success' | 'failed';
}

export interface FileForgeAPI {
  getSystemStats: () => Promise<SystemStats>;
  selectFiles: (options?: { allowMultiple?: boolean; filters?: { name: string; extensions: string[] }[] }) => Promise<FileItem[]>;
  selectOutputFolder: () => Promise<string | null>;
  openPathInExplorer: (targetPath: string) => Promise<boolean>;
  getEngines: () => Promise<EngineInfo[]>;
  getPresets: () => Promise<PresetItem[]>;
  getHistory: () => Promise<HistoryRecord[]>;
  clearHistory: () => Promise<boolean>;
  startConversion: (job: { file: FileItem; targetFormat: string; options?: Record<string, unknown> }) => Promise<{ success: boolean; jobId: string }>;
  cancelConversion: (jobId: string) => Promise<boolean>;
  onConversionProgress: (callback: (data: { jobId: string; progress: number; status: string; error?: string }) => void) => () => void;
  openExternalUrl: (url: string) => Promise<void>;
  getPathForFile?: (file: File) => string;
}

declare global {
  interface Window {
    fileForge: FileForgeAPI;
  }
}
