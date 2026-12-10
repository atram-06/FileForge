import { app, ipcMain, dialog, shell, BrowserWindow, nativeTheme } from 'electron';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';
import { IPC_CHANNELS } from '../../shared/constants';
import { AppSettings, FileItem, HistoryQueryOptions, SystemStats, WorkflowDefinition } from '../../shared/types';
import { getFileExtension, sanitizePath, generateJobId } from '../../shared/utils';
import { FormatDetector } from '../../../engines/formatDetector';
import { EngineRegistry } from '../../../engines/registry';
import { getEngineWorkerPath } from '../../../engines/base';
import {
  addHistoryRecord,
  clearAllHistory,
  deleteAutomationWorkflow,
  deleteHistoryRecord,
  deleteHistoryRecords,
  getAppSettings,
  getAutomationWorkflows,
  getHistoryRecords,
  getHistoryStats,
  getStoredPresets,
  inferOperationName,
  restoreHistoryFromJson,
  saveAutomationWorkflow,
  serializeHistoryRecords,
  updateAppSettings
} from '../db';
import { resolveStoragePaths } from '../storage/paths';
import {
  deleteAIModel,
  downloadAIModel,
  getEnhanceModelsDir,
  importLocalAIModel,
  listAIModels
} from '../models/manager';
import { deleteFilesConfirmed } from '../filemanager';
import { AutomationManager } from '../automation/manager';
import { computePerformanceProfile } from '../performance/pool';
import { getUserPluginsDir, loadExternalPlugins } from '../../../engines/sdk';
import {
  checkForUpdatesOnline,
  generateLocalDiagnosticReport,
  getAppVersion
} from '../diagnostics';

const activeControllers = new Map<string, AbortController>();

function runWorkerJsonCommand(scriptSubpath: string, args: string[]): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const scriptPath = getEngineWorkerPath(scriptSubpath);
    const proc = spawn('python', [scriptPath, ...args], { windowsHide: true });
    let out = '';
    let err = '';
    proc.stdout.on('data', (c) => {
      out += c.toString();
    });
    proc.stderr.on('data', (c) => {
      err += c.toString();
    });
    proc.on('close', () => {
      const lines = out.split('\n').map((l) => l.trim()).filter(Boolean);
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].startsWith('RESULT:')) {
          try {
            resolve(JSON.parse(lines[i].replace('RESULT:', '')) as Record<string, unknown>);
            return;
          } catch {
            // Fall through
          }
        }
      }
      resolve({ success: false, error: err.trim() || 'Worker command returned no result' });
    });
    proc.on('error', (e) => {
      resolve({ success: false, error: e.message });
    });
  });
}

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
  const automation = AutomationManager.getInstance();
  const unsubscribeAutomation = automation.onQueueChange(() => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.AUTOMATION_TASK_EVENT, automation.getQueueSnapshot());
    }
  });
  mainWindow.on('closed', () => {
    unsubscribeAutomation();
  });

  // System stats handler
  ipcMain.handle(IPC_CHANNELS.GET_SYSTEM_STATS, async (): Promise<SystemStats> => {
    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const { defaultOutputDir } = resolveStoragePaths();

    return {
      platform: os.platform(),
      arch: os.arch(),
      cpuModel: cpus[0]?.model || 'Standard CPU',
      cpuCores: cpus.length,
      totalMemoryBytes: totalMem,
      freeMemoryBytes: freeMem,
      memoryUsagePercent: Math.round((usedMem / totalMem) * 100),
      isOffline: true,
      defaultOutputDir,
      appVersion: getAppVersion()
    };
  });

  // Native file selection
  ipcMain.handle(
    IPC_CHANNELS.SELECT_FILES,
    async (_event, options?: { allowMultiple?: boolean; filters?: { name: string; extensions: string[] }[] }): Promise<FileItem[]> => {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: options?.allowMultiple !== false ? ['openFile', 'multiSelections'] : ['openFile'],
        filters: options?.filters || [{ name: 'All Supported Files', extensions: ['*'] }]
      });

      if (result.canceled || result.filePaths.length === 0) {
        return [];
      }

      const files: FileItem[] = [];
      for (const rawPath of result.filePaths) {
        const filePath = sanitizePath(rawPath);
        try {
          const stats = await fs.promises.stat(filePath);
          const detected = FormatDetector.detectByPath(filePath);
          files.push({
            id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: path.basename(filePath),
            path: filePath,
            size: stats.size,
            extension: detected.extension,
            mimeType: detected.mimeType,
            lastModified: stats.mtimeMs,
            status: 'idle'
          });
        } catch {
          // Skip inaccessible file
        }
      }
      return files;
    }
  );

  // Folder selection
  ipcMain.handle(IPC_CHANNELS.SELECT_OUTPUT_FOLDER, async (): Promise<string | null> => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return sanitizePath(result.filePaths[0]);
  });

  // Open file or directory in native Windows Explorer
  ipcMain.handle(IPC_CHANNELS.OPEN_PATH_IN_EXPLORER, async (_event, targetPath: string): Promise<boolean> => {
    if (!targetPath || typeof targetPath !== 'string') return false;
    const safePath = sanitizePath(targetPath);
    if (!fs.existsSync(safePath)) return false;
    shell.showItemInFolder(safePath);
    return true;
  });

  // Open converted file with OS default application
  ipcMain.handle(IPC_CHANNELS.OPEN_FILE, async (_event, targetPath: string) => {
    if (!targetPath || typeof targetPath !== 'string') {
      return { success: false, error: 'Invalid file path' };
    }
    const safePath = sanitizePath(targetPath);
    if (!fs.existsSync(safePath)) {
      return { success: false, error: 'Output file no longer exists on disk.' };
    }
    const openErr = await shell.openPath(safePath);
    if (openErr) {
      return { success: false, error: openErr };
    }
    return { success: true };
  });

  // Engine information
  ipcMain.handle(IPC_CHANNELS.GET_ENGINES, async () => {
    const registry = EngineRegistry.getInstance();
    return await registry.getEngineInfos();
  });

  // Preset management
  ipcMain.handle(IPC_CHANNELS.GET_PRESETS, async () => {
    return await getStoredPresets();
  });

  // History management
  ipcMain.handle(IPC_CHANNELS.GET_HISTORY, async (_event, query?: HistoryQueryOptions) => {
    return await getHistoryRecords(query);
  });

  ipcMain.handle(IPC_CHANNELS.GET_HISTORY_STATS, async () => {
    return await getHistoryStats();
  });

  ipcMain.handle(IPC_CHANNELS.DELETE_HISTORY_RECORD, async (_event, id: string) => {
    if (!id || typeof id !== 'string') return false;
    return await deleteHistoryRecord(id);
  });

  ipcMain.handle(IPC_CHANNELS.DELETE_HISTORY_RECORDS, async (_event, ids: string[]) => {
    if (!Array.isArray(ids)) return 0;
    return await deleteHistoryRecords(ids.filter((id) => typeof id === 'string'));
  });

  ipcMain.handle(IPC_CHANNELS.CLEAR_HISTORY, async () => {
    return await clearAllHistory();
  });

  ipcMain.handle(
    IPC_CHANNELS.EXPORT_HISTORY,
    async (_event, format: 'csv' | 'json', query?: HistoryQueryOptions) => {
      const safeFmt = format === 'csv' ? 'csv' : 'json';
      const records = await getHistoryRecords(query);
      const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
        title: `Export FileForge History (${safeFmt.toUpperCase()})`,
        defaultPath: `fileforge-history-${new Date().toISOString().slice(0, 10)}.${safeFmt}`,
        filters: [
          safeFmt === 'csv'
            ? { name: 'CSV Spreadsheet', extensions: ['csv'] }
            : { name: 'JSON File', extensions: ['json'] }
        ]
      });

      if (canceled || !filePath) {
        return { success: false, error: 'Export cancelled' };
      }

      const content = serializeHistoryRecords(records, safeFmt);
      fs.writeFileSync(sanitizePath(filePath), content, 'utf-8');
      return { success: true, filePath: sanitizePath(filePath), count: records.length };
    }
  );

  ipcMain.handle(IPC_CHANNELS.BACKUP_HISTORY, async () => {
    const records = await getHistoryRecords();
    const { backupsDir } = resolveStoragePaths();
    const defaultName = `fileforge-history-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Backup FileForge Local History',
      defaultPath: path.join(backupsDir, defaultName),
      filters: [{ name: 'FileForge History Backup (JSON)', extensions: ['json'] }]
    });

    if (canceled || !filePath) {
      return { success: false, error: 'Backup cancelled' };
    }

    const content = serializeHistoryRecords(records, 'json');
    fs.writeFileSync(sanitizePath(filePath), content, 'utf-8');
    return { success: true, filePath: sanitizePath(filePath), count: records.length };
  });

  ipcMain.handle(IPC_CHANNELS.RESTORE_HISTORY, async () => {
    const { backupsDir } = resolveStoragePaths();
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Restore FileForge History Backup',
      defaultPath: backupsDir,
      properties: ['openFile'],
      filters: [{ name: 'FileForge History Backup (JSON)', extensions: ['json'] }]
    });

    if (canceled || filePaths.length === 0) {
      return { success: false, error: 'Restore cancelled' };
    }

    try {
      const raw = fs.readFileSync(sanitizePath(filePaths[0]), 'utf-8');
      const res = await restoreHistoryFromJson(raw);
      return { success: true, importedCount: res.importedCount, totalInBackup: res.totalInBackup };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  // Settings management
  ipcMain.handle(IPC_CHANNELS.GET_SETTINGS, async () => {
    return await getAppSettings();
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_SETTINGS, async (_event, partial: Partial<AppSettings>) => {
    const updated = await updateAppSettings(partial || {});
    const themeMode = updated.theme === 'light' ? 'light' : 'dark';
    nativeTheme.themeSource = themeMode;
    if (!mainWindow.isDestroyed()) {
      (mainWindow as unknown as { __minimizeToTray?: boolean }).__minimizeToTray = Boolean(updated.minimizeToTray);
      mainWindow.setBackgroundColor(themeMode === 'dark' ? '#020617' : '#f8fafc');
    }
    return updated;
  });

  // Conversion job dispatcher
  ipcMain.handle(
    IPC_CHANNELS.START_CONVERSION,
    async (_event, payload: { file: FileItem; targetFormat: string; options?: Record<string, unknown> }) => {
      const jobId = generateJobId();
      const startedAt = Date.now();
      const { file, targetFormat } = payload;
      const srcFormat = getFileExtension(file.name) || file.extension || 'unknown';
      const appVersion = app ? app.getVersion() : '0.3.2';
      const settingsJson = payload.options ? JSON.stringify(payload.options) : undefined;

      // Search engine in registry
      const registry = EngineRegistry.getInstance();
      const engine = registry.findEngineFor(srcFormat, targetFormat);

      if (!engine) {
        const errMsg = `No registered conversion engine supports "${srcFormat.toUpperCase()}" -> "${targetFormat.toUpperCase()}".`;
        try {
          await addHistoryRecord({
            id: jobId,
            operationName: inferOperationName('unknown', srcFormat, targetFormat),
            inputFileName: file.name,
            inputPath: file.path,
            outputFileName: '',
            outputPath: '',
            engineId: 'unmatched',
            sourceFormat: srcFormat,
            targetFormat,
            originalSizeBytes: file.size || 0,
            outputSizeBytes: 0,
            durationMs: Date.now() - startedAt,
            startedAt,
            completedAt: Date.now(),
            createdAt: Date.now(),
            settingsJson,
            appVersion,
            status: 'failed',
            errorMessage: errMsg
          });
        } catch (dbErr) {
          console.error('Failed to record failed conversion history:', dbErr);
        }

        return {
          success: false,
          jobId,
          error: errMsg
        };
      }

      const operationName = inferOperationName(engine.id, srcFormat, targetFormat);
      const controller = new AbortController();
      activeControllers.set(jobId, controller);

      // Start asynchronous conversion
      setTimeout(async () => {
        try {
          if (controller.signal.aborted) {
            activeControllers.delete(jobId);
            const completedAt = Date.now();
            await addHistoryRecord({
              id: jobId,
              operationName,
              inputFileName: file.name,
              inputPath: file.path,
              outputFileName: '',
              outputPath: '',
              engineId: engine.id,
              sourceFormat: srcFormat,
              targetFormat,
              originalSizeBytes: file.size || 0,
              outputSizeBytes: 0,
              durationMs: completedAt - startedAt,
              startedAt,
              completedAt,
              createdAt: completedAt,
              settingsJson,
              appVersion,
              status: 'cancelled',
              errorMessage: 'Cancelled by user'
            });
            mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
              jobId,
              progress: 0,
              status: 'Cancelled',
              cancelled: true,
              error: 'Cancelled by user'
            });
            return;
          }

          mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
            jobId,
            progress: 10,
            status: 'Initializing local engine...'
          });

          const result = await engine.convert(
            file,
            targetFormat,
            { ...(payload.options || {}), abortSignal: controller.signal },
            (progress, stage) => {
              mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
                jobId,
                progress,
                status: stage
              });
            }
          );

          activeControllers.delete(jobId);
          const completedAt = Date.now();
          const wasCancelled = Boolean(result.cancelled || controller.signal.aborted);
          const status = wasCancelled ? 'cancelled' : result.success ? 'success' : 'failed';

          try {
            await addHistoryRecord({
              id: jobId,
              operationName,
              inputFileName: file.name,
              inputPath: file.path,
              outputFileName: result.outputPath ? path.basename(result.outputPath) : '',
              outputPath: result.outputPath || '',
              engineId: engine.id,
              sourceFormat: srcFormat,
              targetFormat,
              originalSizeBytes: file.size || 0,
              outputSizeBytes: result.outputSizeBytes || 0,
              durationMs: result.durationMs || completedAt - startedAt,
              startedAt,
              completedAt,
              createdAt: completedAt,
              settingsJson,
              appVersion,
              status,
              errorMessage: wasCancelled ? 'Cancelled by user' : result.error
            });
          } catch (dbErr) {
            console.error('Failed to record conversion history in SQLite:', dbErr);
          }

          mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
            jobId,
            progress: result.success ? 100 : 0,
            status: wasCancelled ? 'Cancelled' : result.success ? 'Conversion completed' : 'Conversion failed',
            cancelled: wasCancelled,
            error: wasCancelled ? 'Cancelled by user' : result.error,
            outputPath: result.outputPath,
            outputFiles: result.outputFiles
          });
        } catch (err: unknown) {
          activeControllers.delete(jobId);
          const completedAt = Date.now();
          const errMsg = err instanceof Error ? err.message : String(err);
          try {
            await addHistoryRecord({
              id: jobId,
              operationName,
              inputFileName: file.name,
              inputPath: file.path,
              outputFileName: '',
              outputPath: '',
              engineId: engine.id,
              sourceFormat: srcFormat,
              targetFormat,
              originalSizeBytes: file.size || 0,
              outputSizeBytes: 0,
              durationMs: completedAt - startedAt,
              startedAt,
              completedAt,
              createdAt: completedAt,
              settingsJson,
              appVersion,
              status: 'failed',
              errorMessage: errMsg
            });
          } catch {
            // Ignore secondary DB failure
          }

          mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
            jobId,
            progress: 0,
            status: 'Failed',
            error: errMsg
          });
        }
      }, 30);

      return { success: true, jobId };
    }
  );

  ipcMain.handle(IPC_CHANNELS.CANCEL_CONVERSION, async (_event, jobId: string) => {
    const controller = activeControllers.get(jobId);
    if (controller) {
      controller.abort();
      return true;
    }
    return false;
  });

  ipcMain.handle(IPC_CHANNELS.GET_PDF_INFO, async (_event, filePath: string, maxPages = 12) => {
    if (!filePath || typeof filePath !== 'string') return { success: false, error: 'Invalid PDF path' };
    const safePath = sanitizePath(filePath);
    if (!fs.existsSync(safePath)) return { success: false, error: 'PDF file not found' };
    return await runWorkerJsonCommand('engines/pdf/pdfWorker.py', ['info', safePath, String(maxPages)]);
  });

  ipcMain.handle(IPC_CHANNELS.LIST_ARCHIVE, async (_event, filePath: string) => {
    if (!filePath || typeof filePath !== 'string') return { success: false, error: 'Invalid archive path' };
    const safePath = sanitizePath(filePath);
    if (!fs.existsSync(safePath)) return { success: false, error: 'Archive file not found' };
    return await runWorkerJsonCommand('engines/archives/archiveWorker.py', ['list', safePath]);
  });

  ipcMain.handle(IPC_CHANNELS.RUN_DEV_UTILITY, async (_event, action: string, content: string, extra?: string) => {
    if (!action || typeof action !== 'string') return { success: false, error: 'Invalid utility action' };
    const payload = JSON.stringify({ content: content ?? '', extra: extra ?? '' });
    return await runWorkerJsonCommand('engines/developer/devWorker.py', ['inline', action, payload]);
  });

  ipcMain.handle(IPC_CHANNELS.CHECK_OUTPUT_EXISTS, async (_event, targetPath: string) => {
    if (!targetPath || typeof targetPath !== 'string') return false;
    return fs.existsSync(sanitizePath(targetPath));
  });

  ipcMain.handle(IPC_CHANNELS.ENHANCE_HARDWARE, async () => {
    return await runWorkerJsonCommand('engines/enhance/enhanceWorker.py', ['hardware']);
  });

  ipcMain.handle(IPC_CHANNELS.ENHANCE_PREVIEW, async (_event, filePath: string, options: Record<string, unknown>) => {
    if (!filePath || typeof filePath !== 'string') return { success: false, error: 'Invalid image path' };
    const safePath = sanitizePath(filePath);
    if (!fs.existsSync(safePath)) return { success: false, error: 'Image file not found' };
    const modelsDir = getEnhanceModelsDir();
    return await runWorkerJsonCommand('engines/enhance/enhanceWorker.py', [
      'preview',
      safePath,
      JSON.stringify(options || {}),
      modelsDir
    ]);
  });

  ipcMain.handle(IPC_CHANNELS.ENHANCE_SAVE_AS, async (_event, filePath: string, options: Record<string, unknown>) => {
    if (!filePath || typeof filePath !== 'string') return { success: false, error: 'Invalid image path' };
    const safeInput = sanitizePath(filePath);
    if (!fs.existsSync(safeInput)) return { success: false, error: 'Source image file not found' };

    const ext = String(options?.outputFormat || 'png').toLowerCase();
    const base = path.basename(safeInput, path.extname(safeInput));
    const { canceled, filePath: savePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Enhanced Image As',
      defaultPath: path.join(path.dirname(safeInput), `${base}_enhanced.${ext}`),
      filters: [
        { name: `${ext.toUpperCase()} Image`, extensions: [ext] },
        { name: 'All Images', extensions: ['png', 'jpg', 'webp', 'tiff', 'bmp'] }
      ]
    });

    if (canceled || !savePath) {
      return { success: false, error: 'Save cancelled' };
    }

    const safeOut = sanitizePath(savePath);
    const startedAt = Date.now();
    const modelsDir = getEnhanceModelsDir();
    const res = await runWorkerJsonCommand('engines/enhance/enhanceWorker.py', [
      'enhance',
      safeInput,
      safeOut,
      JSON.stringify(options || {}),
      modelsDir
    ]);

    const completedAt = Date.now();
    const origSize = fs.existsSync(safeInput) ? fs.statSync(safeInput).size : 0;
    const outSize = Number(res.outputSize || 0);
    try {
      await addHistoryRecord({
        id: generateJobId(),
        operationName: 'Image Enhancement',
        inputFileName: path.basename(safeInput),
        inputPath: safeInput,
        outputFileName: res.success ? path.basename(safeOut) : '',
        outputPath: res.success ? safeOut : '',
        engineId: 'image-enhance-engine',
        sourceFormat: getFileExtension(safeInput),
        targetFormat: ext,
        originalSizeBytes: origSize,
        outputSizeBytes: outSize,
        durationMs: completedAt - startedAt,
        startedAt,
        completedAt,
        createdAt: completedAt,
        settingsJson: JSON.stringify(options || {}),
        appVersion: app ? app.getVersion() : '0.3.4',
        status: res.success ? 'success' : 'failed',
        errorMessage: res.error ? String(res.error) : undefined
      });
    } catch {
      // Ignore history write error
    }

    return res;
  });

  ipcMain.handle(IPC_CHANNELS.GET_AI_MODELS, async () => {
    return listAIModels();
  });

  ipcMain.handle(IPC_CHANNELS.IMPORT_AI_MODEL, async (_event, targetModelId?: string) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Local ONNX AI Model',
      properties: ['openFile'],
      filters: [{ name: 'ONNX Neural Network Model', extensions: ['onnx'] }]
    });
    if (canceled || filePaths.length === 0) {
      return { success: false, error: 'Import cancelled' };
    }
    try {
      const model = importLocalAIModel(sanitizePath(filePaths[0]), targetModelId);
      return { success: true, model };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DOWNLOAD_AI_MODEL, async (_event, modelId: string) => {
    try {
      const model = await downloadAIModel(modelId);
      return { success: true, model };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DELETE_AI_MODEL, async (_event, modelId: string) => {
    return deleteAIModel(modelId);
  });

  ipcMain.handle(
    IPC_CHANNELS.SECURITY_HASH_COMPARE,
    async (_event, fileA: string, fileB?: string, expectedHash?: string) => {
      const payload = JSON.stringify({
        fileA: sanitizePath(fileA || ''),
        fileB: fileB ? sanitizePath(fileB) : '',
        expectedHash: expectedHash || ''
      });
      return await runWorkerJsonCommand('engines/security/securityWorker.py', ['hash_compare', payload]);
    }
  );

  ipcMain.handle(IPC_CHANNELS.FM_SCAN_DUPLICATES, async (_event, rootDir: string) => {
    return await runWorkerJsonCommand('engines/filemanager/fileManagerWorker.py', [
      'find_duplicates',
      sanitizePath(rootDir || '')
    ]);
  });

  ipcMain.handle(IPC_CHANNELS.FM_SCAN_DUPLICATE_IMAGES, async (_event, rootDir: string, maxDistance = 5) => {
    return await runWorkerJsonCommand('engines/filemanager/fileManagerWorker.py', [
      'find_duplicate_images',
      sanitizePath(rootDir || ''),
      String(maxDistance)
    ]);
  });

  ipcMain.handle(IPC_CHANNELS.FM_ANALYZE_STORAGE, async (_event, rootDir: string) => {
    return await runWorkerJsonCommand('engines/filemanager/fileManagerWorker.py', [
      'analyze_storage',
      sanitizePath(rootDir || '')
    ]);
  });

  ipcMain.handle(IPC_CHANNELS.FM_BULK_RENAME, async (_event, rootDir: string, options: Record<string, unknown>) => {
    return await runWorkerJsonCommand('engines/filemanager/fileManagerWorker.py', [
      'bulk_rename',
      sanitizePath(rootDir || ''),
      JSON.stringify(options || {})
    ]);
  });

  ipcMain.handle(
    IPC_CHANNELS.FM_ORGANIZE_FOLDER,
    async (_event, rootDir: string, mode: 'by_type' | 'by_date', dryRun: boolean) => {
      return await runWorkerJsonCommand('engines/filemanager/fileManagerWorker.py', [
        'organize',
        sanitizePath(rootDir || ''),
        mode === 'by_date' ? 'by_date' : 'by_type',
        dryRun ? 'true' : 'false'
      ]);
    }
  );

  ipcMain.handle(IPC_CHANNELS.FM_DELETE_FILES, async (_event, paths: string[], confirmed: boolean) => {
    return deleteFilesConfirmed(Array.isArray(paths) ? paths : [], Boolean(confirmed));
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_GET_WORKFLOWS, async () => {
    return await getAutomationWorkflows();
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_SAVE_WORKFLOW, async (_event, workflow: WorkflowDefinition) => {
    const saved = await saveAutomationWorkflow({
      ...workflow,
      watchFolder: workflow.watchFolder ? sanitizePath(workflow.watchFolder) : undefined,
      outputFolder: workflow.outputFolder ? sanitizePath(workflow.outputFolder) : undefined
    });
    await automation.syncWatchers();
    return saved;
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_DELETE_WORKFLOW, async (_event, id: string) => {
    const deleted = await deleteAutomationWorkflow(id);
    await automation.syncWatchers();
    return deleted;
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_RUN_WORKFLOW, async (_event, workflowId: string, inputFiles?: string[]) => {
    const workflows = await getAutomationWorkflows();
    const wf = workflows.find((w) => w.id === workflowId);
    if (!wf) return { success: false, error: 'Workflow not found' };

    let filesToRun = Array.isArray(inputFiles) ? inputFiles.map((p) => sanitizePath(p)) : [];
    if (filesToRun.length === 0 && wf.watchFolder && fs.existsSync(wf.watchFolder)) {
      const folder = path.resolve(wf.watchFolder);
      filesToRun = fs
        .readdirSync(folder)
        .map((n) => path.join(folder, n))
        .filter((p) => !automation.shouldIgnoreWatchedFile(wf, p));
    }

    if (filesToRun.length === 0) {
      return { success: false, error: 'Select input files or ensure the configured folder contains matching files' };
    }
    const task = await automation.enqueueWorkflow(wf, filesToRun, 'manual');
    return { success: true, task };
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_GET_QUEUE, async () => {
    return automation.getQueueSnapshot();
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_CANCEL_TASK, async (_event, taskId: string) => {
    return automation.cancelTask(taskId);
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_RETRY_TASK, async (_event, taskId: string) => {
    return await automation.retryTask(taskId);
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_CLEAR_COMPLETED, async () => {
    return automation.clearCompletedTasks();
  });

  ipcMain.handle(IPC_CHANNELS.AUTOMATION_TOGGLE_WATCHERS_PAUSED, async (_event, paused: boolean) => {
    return await automation.setWatchersPaused(Boolean(paused));
  });

  ipcMain.handle(IPC_CHANNELS.AI_OCR_PROBE, async () => {
    return await runWorkerJsonCommand('engines/ai/ocrWorker.py', ['probe']);
  });

  ipcMain.handle(
    IPC_CHANNELS.AI_OCR_RUN,
    async (
      _event,
      options: {
        filePath: string;
        mode: 'extract' | 'searchable_pdf';
        language?: string;
        exportFormat?: 'txt' | 'docx';
        outputPath?: string;
      }
    ) => {
      const startedAt = Date.now();
      const inputPath = sanitizePath(options.filePath || '');
      const lang = String(options.language || 'en');
      const { defaultOutputDir } = resolveStoragePaths();
      const base = path.basename(inputPath, path.extname(inputPath));

      let result: Record<string, unknown>;
      let outPath = options.outputPath ? sanitizePath(options.outputPath) : '';

      if (options.mode === 'searchable_pdf') {
        if (!outPath) outPath = path.join(defaultOutputDir, `${base}_searchable_${startedAt}.pdf`);
        result = await runWorkerJsonCommand('engines/ai/ocrWorker.py', [
          'searchable_pdf',
          inputPath,
          outPath,
          lang
        ]);
      } else {
        const ext = options.exportFormat === 'docx' ? 'docx' : 'txt';
        if (!outPath && options.exportFormat) {
          outPath = path.join(defaultOutputDir, `${base}_ocr_${startedAt}.${ext}`);
        }
        const args = ['extract', inputPath, lang];
        if (outPath) args.push(outPath);
        result = await runWorkerJsonCommand('engines/ai/ocrWorker.py', args);
      }

      const completedAt = Date.now();
      try {
        const inSize = fs.existsSync(inputPath) ? fs.statSync(inputPath).size : 0;
        await addHistoryRecord({
          id: generateJobId(),
          operationName: options.mode === 'searchable_pdf' ? 'Searchable PDF OCR' : 'Offline OCR Extraction',
          inputFileName: path.basename(inputPath),
          inputPath,
          outputFileName: outPath ? path.basename(outPath) : '',
          outputPath: outPath,
          engineId: 'offline-ai-engine',
          sourceFormat: getFileExtension(inputPath) || 'file',
          targetFormat: options.mode === 'searchable_pdf' ? 'searchable-pdf' : options.exportFormat || 'txt',
          originalSizeBytes: inSize,
          outputSizeBytes: Number(result.outputSize || 0),
          durationMs: completedAt - startedAt,
          startedAt,
          completedAt,
          createdAt: completedAt,
          status: result.success ? 'success' : 'failed',
          errorMessage: result.error ? String(result.error) : undefined
        });
      } catch {}

      return result;
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.AI_DOC_ASSISTANT,
    async (
      _event,
      options: {
        action: 'index_status' | 'ask' | 'summarize' | 'key_points' | 'study_notes' | 'generate_qa' | 'search';
        filePath: string;
        query?: string;
      }
    ) => {
      const { userDataDir, modelsDir } = resolveStoragePaths();
      const indexDir = path.join(userDataDir, 'ai_index');
      return await runWorkerJsonCommand('engines/ai/docAssistantWorker.py', [
        options.action || 'summarize',
        sanitizePath(options.filePath || ''),
        String(options.query || ''),
        indexDir,
        modelsDir
      ]);
    }
  );

  ipcMain.handle(IPC_CHANNELS.AI_TRANSCRIBE_PROBE, async () => {
    const { modelsDir } = resolveStoragePaths();
    return await runWorkerJsonCommand('engines/ai/transcribeWorker.py', ['probe', modelsDir]);
  });

  ipcMain.handle(
    IPC_CHANNELS.AI_TRANSCRIBE_RUN,
    async (
      _event,
      options: {
        filePath: string;
        format: 'srt' | 'vtt' | 'txt';
        modelName?: string;
        language?: string;
        outputPath?: string;
      }
    ) => {
      const startedAt = Date.now();
      const inputPath = sanitizePath(options.filePath || '');
      const fmt = options.format === 'vtt' ? 'vtt' : options.format === 'txt' ? 'txt' : 'srt';
      const { defaultOutputDir, modelsDir } = resolveStoragePaths();
      const base = path.basename(inputPath, path.extname(inputPath));
      const outPath = options.outputPath
        ? sanitizePath(options.outputPath)
        : path.join(defaultOutputDir, `${base}_transcript_${startedAt}.${fmt}`);

      const result = await runWorkerJsonCommand('engines/ai/transcribeWorker.py', [
        'transcribe',
        inputPath,
        outPath,
        fmt,
        String(options.modelName || 'base'),
        String(options.language || 'auto'),
        modelsDir
      ]);

      const completedAt = Date.now();
      try {
        const inSize = fs.existsSync(inputPath) ? fs.statSync(inputPath).size : 0;
        await addHistoryRecord({
          id: generateJobId(),
          operationName: `Offline Whisper Transcription (${fmt.toUpperCase()})`,
          inputFileName: path.basename(inputPath),
          inputPath,
          outputFileName: path.basename(outPath),
          outputPath: outPath,
          engineId: 'offline-ai-engine',
          sourceFormat: getFileExtension(inputPath) || 'media',
          targetFormat: fmt,
          originalSizeBytes: inSize,
          outputSizeBytes: Number(result.outputSize || 0),
          durationMs: completedAt - startedAt,
          startedAt,
          completedAt,
          createdAt: completedAt,
          status: result.success ? 'success' : 'failed',
          errorMessage: result.error ? String(result.error) : undefined
        });
      } catch {}

      return result;
    }
  );

  ipcMain.handle(IPC_CHANNELS.PERF_GET_PROFILE, async () => {
    const settings = await getAppSettings().catch(() => undefined);
    return computePerformanceProfile(settings);
  });

  ipcMain.handle(IPC_CHANNELS.PLUGINS_LIST, async () => {
    const plugins = loadExternalPlugins(EngineRegistry.getInstance());
    return { plugins, pluginsDir: getUserPluginsDir() };
  });

  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_GET, async () => {
    return await generateLocalDiagnosticReport();
  });

  ipcMain.handle(IPC_CHANNELS.DIAGNOSTICS_EXPORT, async () => {
    const report = await generateLocalDiagnosticReport();
    const { logsDir } = resolveStoragePaths();
    const defaultName = `fileforge-diagnostics-v${report.appVersion}-${new Date().toISOString().slice(0, 10)}.json`;
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save FileForge Diagnostic Report',
      defaultPath: path.join(logsDir, defaultName),
      filters: [{ name: 'Diagnostic Report (JSON)', extensions: ['json'] }]
    });
    if (canceled || !filePath) {
      return { success: false, error: 'Export cancelled' };
    }
    fs.writeFileSync(sanitizePath(filePath), JSON.stringify(report, null, 2), 'utf-8');
    return { success: true, filePath: sanitizePath(filePath) };
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_CHECK, async () => {
    return await checkForUpdatesOnline();
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_EXTERNAL_URL, async (_event, url: string) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      await shell.openExternal(url);
    }
  });
}
