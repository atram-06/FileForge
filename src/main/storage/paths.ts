import fs from 'fs';
import os from 'os';
import path from 'path';

export interface AppStoragePaths {
  userDataDir: string;
  dbFilePath: string;
  logsDir: string;
  tempDir: string;
  backupsDir: string;
  modelsDir: string;
  defaultOutputDir: string;
}

function getElectronApp(): Electron.App | null {
  try {
    if (!process.versions?.electron) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const electron = require('electron') as { app?: Electron.App };
    return electron?.app ?? null;
  } catch {
    return null;
  }
}

function ensureDir(dirPath: string): string {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

/**
 * Resolves device-specific persistent and temporary storage directories strictly
 * outside the Git repository working tree.
 */
export function resolveStoragePaths(overrideUserDataDir?: string): AppStoragePaths {
  const electronApp = getElectronApp();
  const envUserData = process.env.FILEFORGE_USER_DATA_DIR?.trim();

  let userDataDir: string;
  if (overrideUserDataDir) {
    userDataDir = path.resolve(overrideUserDataDir);
  } else if (envUserData) {
    userDataDir = path.resolve(envUserData);
  } else if (electronApp) {
    userDataDir = electronApp.getPath('userData');
  } else {
    // Non-Electron test/CLI fallback outside the repository directory
    userDataDir = path.join(os.tmpdir(), 'fileforge-userdata');
  }

  let tempBaseDir: string;
  if (electronApp) {
    tempBaseDir = electronApp.getPath('temp');
  } else {
    tempBaseDir = os.tmpdir();
  }

  let downloadsDir: string;
  if (electronApp) {
    try {
      downloadsDir = electronApp.getPath('downloads');
    } catch {
      downloadsDir = path.join(os.homedir(), 'Downloads');
    }
  } else {
    downloadsDir = path.join(os.homedir(), 'Downloads');
  }

  const logsDir = path.join(userDataDir, 'logs');
  const tempDir = path.join(tempBaseDir, 'fileforge-temp');
  const backupsDir = path.join(userDataDir, 'backups');
  const modelsDir = path.join(userDataDir, 'models');
  const dbFilePath = path.join(userDataDir, 'fileforge.sqlite');
  const defaultOutputDir = path.join(downloadsDir, 'FileForge');

  ensureDir(userDataDir);
  ensureDir(logsDir);
  ensureDir(tempDir);
  ensureDir(backupsDir);
  ensureDir(modelsDir);

  return {
    userDataDir,
    dbFilePath,
    logsDir,
    tempDir,
    backupsDir,
    modelsDir,
    defaultOutputDir
  };
}

/**
 * Known legacy repo-local database locations that may contain pre-v0.3.1 local history.
 */
export function getLegacyDatabaseCandidates(repoRoot: string = process.cwd()): string[] {
  const resolvedRoot = path.resolve(repoRoot);
  return [
    path.join(resolvedRoot, '.fileforge_data', 'fileforge.sqlite'),
    path.join(resolvedRoot, 'fileforge-data', 'fileforge.sqlite'),
    path.join(resolvedRoot, 'userData', 'fileforge.sqlite'),
    path.join(resolvedRoot, 'fileforge.sqlite')
  ];
}

/**
 * Cleans stale files inside FileForge's temporary directory without touching user files.
 */
export function cleanupTempDirectory(tempDir: string): number {
  if (!fs.existsSync(tempDir)) return 0;
  let removed = 0;
  for (const entry of fs.readdirSync(tempDir)) {
    const entryPath = path.join(tempDir, entry);
    try {
      fs.rmSync(entryPath, { recursive: true, force: true });
      removed++;
    } catch {
      // Ignore locked temp entries
    }
  }
  return removed;
}
