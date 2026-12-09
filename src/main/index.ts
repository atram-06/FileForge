import { app, BrowserWindow } from 'electron';
import path from 'path';
import { registerIpcHandlers } from './ipc';
import { initializeDatabase } from './db';
import { EngineRegistry } from '../../engines/registry';
import { DocumentEngine } from '../../engines/documents';
import { ImageEngine } from '../../engines/images';
import { PdfEngine } from '../../engines/pdf';
import { MediaEngine } from '../../engines/media';
import { ArchiveEngine } from '../../engines/archives';
import { DeveloperEngine } from '../../engines/developer';
import { ImageEnhanceEngine } from '../../engines/enhance';
import { SecurityEngine } from '../../engines/security';

import fs from 'fs';
import { resolveStoragePaths, cleanupTempDirectory } from './storage/paths';

function appendRuntimeLog(filename: string, content: string): void {
  try {
    const { logsDir } = resolveStoragePaths();
    fs.appendFileSync(path.join(logsDir, filename), content);
  } catch {
    // Ignore log write failure
  }
}

process.on('uncaughtException', (err) => {
  appendRuntimeLog('crash.log', `[${new Date().toISOString()}] ${err.stack || String(err)}\n`);
});

process.on('unhandledRejection', (reason) => {
  appendRuntimeLog('rejection.log', `[${new Date().toISOString()}] ${String(reason)}\n`);
});

let mainWindow: BrowserWindow | null = null;

function initializeEngines(): void {
  const registry = EngineRegistry.getInstance();
  try {
    registry.register(new DocumentEngine());
  } catch {}
  try {
    registry.register(new ImageEngine());
  } catch {}
  try {
    registry.register(new PdfEngine());
  } catch {}
  try {
    registry.register(new MediaEngine());
  } catch {}
  try {
    registry.register(new ArchiveEngine());
  } catch {}
  try {
    registry.register(new DeveloperEngine());
  } catch {}
  try {
    registry.register(new ImageEnhanceEngine());
  } catch {}
  try {
    registry.register(new SecurityEngine());
  } catch {}
}

function createWindow(): BrowserWindow {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#020617',
    title: 'FileForge — Universal Offline File Processing Studio',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    }
  });

  // In production load local dist/index.html; in development connect to Vite dev server
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    appendRuntimeLog('fail_load.log', `[${new Date().toISOString()}] ${code}: ${desc} (${url})\n`);
  });

  mainWindow.webContents.on('console-message', (_e, level, message, line, sourceId) => {
    appendRuntimeLog('renderer.log', `[${new Date().toISOString()}] [L${level}] ${message} (${sourceId}:${line})\n`);
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow?.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

app.whenReady().then(async () => {
  // Initialize registered conversion engines
  initializeEngines();

  // Initialize local SQLite data storage
  try {
    await initializeDatabase();
  } catch (err) {
    console.error('Failed to initialize local SQLite database:', err);
  }

  const win = createWindow();
  registerIpcHandlers(win);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  try {
    cleanupTempDirectory(resolveStoragePaths().tempDir);
  } catch {
    // Ignore cleanup error
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
