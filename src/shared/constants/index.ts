import { ModuleId, PresetItem } from '../types';

export const IPC_CHANNELS = {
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

export interface ModuleNavigationItem {
  id: ModuleId;
  label: string;
  icon: string;
  badge?: string;
  category: 'core' | 'studios' | 'productivity' | 'system';
}

export const MODULE_NAVIGATION: ModuleNavigationItem[] = [
  { id: 'home', label: 'Home Dashboard', icon: 'LayoutDashboard', category: 'core' },
  { id: 'universal-converter', label: 'Universal Converter', icon: 'RefreshCw', category: 'core' },
  
  // Studios
  { id: 'documents', label: 'Document Studio', icon: 'FileText', category: 'studios' },
  { id: 'pdf-tools', label: 'PDF Studio', icon: 'FileStack', category: 'studios' },
  { id: 'images', label: 'Image Studio', icon: 'Image', category: 'studios' },
  { id: 'videos', label: 'Video Studio', icon: 'Film', category: 'studios' },
  { id: 'audio', label: 'Audio Studio', icon: 'Music', category: 'studios' },
  { id: 'archives', label: 'Archive Studio', icon: 'Archive', category: 'studios' },
  { id: 'developer-tools', label: 'Developer Studio', icon: 'Code2', category: 'studios' },
  { id: 'ai-studio', label: 'Offline AI Studio', icon: 'Sparkles', badge: 'Offline', category: 'studios' },
  { id: 'ocr-studio', label: 'OCR Studio', icon: 'ScanText', category: 'studios' },

  // Productivity
  { id: 'student-studio', label: 'Student Studio', icon: 'GraduationCap', badge: 'Pro', category: 'productivity' },
  { id: 'security', label: 'Security & Privacy', icon: 'ShieldCheck', category: 'productivity' },
  { id: 'automation', label: 'Automation & Watcher', icon: 'Workflow', category: 'productivity' },
  { id: 'file-manager', label: 'Smart File Manager', icon: 'FolderSearch', category: 'productivity' },
  { id: 'presets', label: 'Smart Presets', icon: 'Sliders', category: 'productivity' },

  // System
  { id: 'history', label: 'Conversion History', icon: 'History', category: 'system' },
  { id: 'settings', label: 'Settings', icon: 'Settings', category: 'system' },
  { id: 'about', label: 'About FileForge', icon: 'Info', category: 'system' },
];

export const DEFAULT_PRESETS: PresetItem[] = [
  {
    id: 'college-doc',
    name: 'College Assignment PDF',
    category: 'student',
    description: 'Compress below 10MB, retain clear font rendering and crisp diagrams for portal submissions.',
    targetFormat: 'pdf',
    maxFileSizeKB: 10240
  },
  {
    id: 'gov-cert',
    name: 'Government Portal Certificate',
    category: 'government',
    description: 'Compress certificates to under 300KB as required by state and central recruitment portals.',
    targetFormat: 'pdf',
    maxFileSizeKB: 300
  },
  {
    id: 'passport-photo',
    name: 'Passport Photograph Format',
    category: 'job',
    description: 'Resize to standard 35x45mm (600x750px), clean background, optimized below 50KB.',
    targetFormat: 'jpg',
    maxFileSizeKB: 50,
    dimensions: { width: 600, height: 750 }
  },
  {
    id: 'email-attachment',
    name: 'Email Friendly PDF',
    category: 'custom',
    description: 'Standard 72-150 DPI optimization ensuring attachments stay safely below the 25MB ceiling.',
    targetFormat: 'pdf',
    maxFileSizeKB: 15360
  }
];
