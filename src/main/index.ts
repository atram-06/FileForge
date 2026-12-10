import { app, BrowserWindow, Menu, nativeImage, nativeTheme, Tray } from 'electron';
import path from 'path';
import { registerIpcHandlers } from './ipc';
import { getAppSettings, initializeDatabase } from './db';
import { EngineRegistry } from '../../engines/registry';
import { DocumentEngine } from '../../engines/documents';
import { ImageEngine } from '../../engines/images';
import { PdfEngine } from '../../engines/pdf';
import { MediaEngine } from '../../engines/media';
import { ArchiveEngine } from '../../engines/archives';
import { DeveloperEngine } from '../../engines/developer';
import { ImageEnhanceEngine } from '../../engines/enhance';
import { SecurityEngine } from '../../engines/security';
import { OfflineAIEngine } from '../../engines/ai';
import { loadExternalPlugins } from '../../engines/sdk';
import { AutomationManager } from './automation/manager';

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
let appTray: Tray | null = null;
let isQuitting = false;

if (process.platform === 'win32') {
  app.setAppUserModelId('com.fileforge.app');
}

function resolveAssetPath(fileName: string): string | null {
  const candidates = [
    path.join(process.resourcesPath || '', 'assets', fileName),
    path.join(__dirname, '../../assets', fileName),
    path.join(app.getAppPath(), 'assets', fileName),
    path.join(process.cwd(), 'assets', fileName)
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveWindowIconPath(): string | undefined {
  if (process.platform === 'win32') {
    return resolveAssetPath('icon.ico') || resolveAssetPath('icon.png') || undefined;
  }
  return resolveAssetPath('icon.png') || undefined;
}

function createTrayIcon() {
  const trayPath = resolveAssetPath('tray-icon.png') || resolveAssetPath('icon.png');
  if (trayPath) {
    const img = nativeImage.createFromPath(trayPath);
    if (!img.isEmpty()) {
      return img.resize({ width: 16, height: 16, quality: 'best' });
    }
  }

  // Fallback 16x16 BGRA raw buffer: indigo badge with stylized white 'F'
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isF =
        (x >= 4 && x <= 6 && y >= 3 && y <= 12) ||
        (y >= 3 && y <= 5 && x >= 4 && x <= 11) ||
        (y >= 7 && y <= 8 && x >= 4 && x <= 10);
      if (isF) {
        buf[idx] = 255; // B
        buf[idx + 1] = 255; // G
        buf[idx + 2] = 255; // R
        buf[idx + 3] = 255; // A
      } else {
        buf[idx] = 229; // B (Indigo-ish)
        buf[idx + 1] = 70; // G
        buf[idx + 2] = 79; // R
        buf[idx + 3] = 255; // A
      }
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function setupSystemTray(): void {
  if (appTray) return;
  try {
    appTray = new Tray(createTrayIcon());
    appTray.setToolTip('FileForge — Offline File Processing Studio');

    const updateMenu = () => {
      if (!appTray) return;
      const snap = AutomationManager.getInstance().getQueueSnapshot();
      const menu = Menu.buildFromTemplate([
        {
          label: 'Open FileForge',
          click: () => {
            if (!mainWindow || mainWindow.isDestroyed()) {
              mainWindow = createWindow();
              registerIpcHandlers(mainWindow);
            } else {
              mainWindow.show();
              mainWindow.focus();
            }
          }
        },
        {
          label: snap.watchersPaused ? 'Resume Folder Watchers' : 'Pause Folder Watchers',
          click: async () => {
            await AutomationManager.getInstance().setWatchersPaused(!snap.watchersPaused);
            updateMenu();
          }
        },
        { type: 'separator' },
        {
          label: 'Quit FileForge',
          click: () => {
            isQuitting = true;
            app.quit();
          }
        }
      ]);
      appTray.setContextMenu(menu);
    };

    updateMenu();
    AutomationManager.getInstance().onQueueChange(updateMenu);
    appTray.on('double-click', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (err) {
    console.warn('Tray initialization skipped:', err);
  }
}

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
  try {
    registry.register(new OfflineAIEngine());
  } catch {}
  try {
    loadExternalPlugins(registry);
  } catch {}
}

function createWindow(): BrowserWindow {
  const windowIconPath = resolveWindowIconPath();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    icon: windowIconPath,
    backgroundColor: '#020617',
    title: 'FileForge — Universal Offline File Processing Studio',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false
    }
  });

  if (windowIconPath) {
    try {
      mainWindow.setIcon(windowIconPath);
    } catch {
      // Ignore icon assignment errors on unsupported platforms
    }
  }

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

  mainWindow.on('close', (event) => {
    if (isQuitting) return;
    // Defer async lookup cleanly; synchronously check cached preference if stored via window property
    if ((mainWindow as unknown as { __minimizeToTray?: boolean }).__minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  void getAppSettings()
    .then((s) => {
      const themeMode = s.theme === 'light' ? 'light' : 'dark';
      nativeTheme.themeSource = themeMode;
      if (mainWindow && !mainWindow.isDestroyed()) {
        (mainWindow as unknown as { __minimizeToTray?: boolean }).__minimizeToTray = Boolean(s.minimizeToTray);
        mainWindow.setBackgroundColor(themeMode === 'dark' ? '#020617' : '#f8fafc');
      }
    })
    .catch(() => {
      nativeTheme.themeSource = 'dark';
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
  setupSystemTray();

  const automation = AutomationManager.getInstance();
  void automation.syncWatchers();
  automation.startScheduler();

  app.on('before-quit', () => {
    isQuitting = true;
    automation.shutdown();
    if (appTray) {
      appTray.destroy();
      appTray = null;
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  try {
    AutomationManager.getInstance().shutdown();
    cleanupTempDirectory(resolveStoragePaths().tempDir);
  } catch {
    // Ignore cleanup error
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
