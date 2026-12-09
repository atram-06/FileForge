import { ipcMain, dialog, shell, BrowserWindow } from 'electron';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { IPC_CHANNELS } from '../../shared/constants';
import { FileItem, SystemStats } from '../../shared/types';
import { getFileExtension, sanitizePath, generateJobId } from '../../shared/utils';
import { FormatDetector } from '../../../engines/formatDetector';
import { EngineRegistry } from '../../../engines/registry';
import { getHistoryRecords, clearAllHistory, getStoredPresets, addHistoryRecord } from '../db';
import { resolveStoragePaths } from '../storage/paths';

export function registerIpcHandlers(mainWindow: BrowserWindow): void {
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
      defaultOutputDir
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
    const safePath = sanitizePath(targetPath);
    if (!fs.existsSync(safePath)) return false;
    shell.showItemInFolder(safePath);
    return true;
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
  ipcMain.handle(IPC_CHANNELS.GET_HISTORY, async () => {
    return await getHistoryRecords();
  });

  ipcMain.handle(IPC_CHANNELS.CLEAR_HISTORY, async () => {
    return await clearAllHistory();
  });

  // Conversion job dispatcher
  ipcMain.handle(
    IPC_CHANNELS.START_CONVERSION,
    async (_event, payload: { file: FileItem; targetFormat: string; options?: Record<string, unknown> }) => {
      const jobId = generateJobId();
      const { file, targetFormat } = payload;
      const srcFormat = getFileExtension(file.name);

      // Search engine in registry
      const registry = EngineRegistry.getInstance();
      const engine = registry.findEngineFor(srcFormat, targetFormat);

      if (!engine) {
        return {
          success: false,
          jobId,
          error: `No registered conversion engine supports "${srcFormat.toUpperCase()}" -> "${targetFormat.toUpperCase()}".`
        };
      }

      // Start asynchronous conversion
      setTimeout(async () => {
        try {
          mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
            jobId,
            progress: 10,
            status: 'Initializing local engine...'
          });

          const result = await engine.convert(file, targetFormat, payload.options, (progress, stage) => {
            mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
              jobId,
              progress,
              status: stage
            });
          });

          if (result.success && result.outputPath) {
            try {
              await addHistoryRecord({
                id: jobId,
                inputFileName: file.name,
                inputPath: file.path,
                outputFileName: path.basename(result.outputPath),
                outputPath: result.outputPath,
                engineId: engine.id,
                sourceFormat: srcFormat,
                targetFormat,
                originalSizeBytes: file.size,
                outputSizeBytes: result.outputSizeBytes || 0,
                durationMs: result.durationMs,
                createdAt: Date.now(),
                status: 'success'
              });
            } catch (dbErr) {
              console.error('Failed to record conversion history in SQLite:', dbErr);
            }
          }

          mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
            jobId,
            progress: 100,
            status: result.success ? 'Conversion completed' : 'Conversion failed',
            error: result.error,
            outputPath: result.outputPath
          });
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : String(err);
          mainWindow.webContents.send(IPC_CHANNELS.CONVERSION_PROGRESS, {
            jobId,
            progress: 0,
            status: 'Failed',
            error: errMsg
          });
        }
      }, 50);

      return { success: true, jobId };
    }
  );

  ipcMain.handle(IPC_CHANNELS.CANCEL_CONVERSION, async () => {
    return true;
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_EXTERNAL_URL, async (_event, url: string) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      await shell.openExternal(url);
    }
  });
}
