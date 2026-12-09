import fs from 'fs';
import path from 'path';
import os from 'os';
import https from 'https';
import { spawnSync } from 'child_process';
import { resolveStoragePaths } from '../storage/paths';
import { EngineRegistry } from '../../../engines/registry';
import { getAppSettings, getDatabaseFilePath, getHistoryStats } from '../db';
import { computePerformanceProfile } from '../performance/pool';
import { DiagnosticReport } from '../../shared/types';

export function getAppVersion(): string {
  try {
    if (process.versions?.electron) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { app } = require('electron');
      if (app && typeof app.getVersion === 'function') {
        return app.getVersion();
      }
    }
  } catch {}
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    if (fs.existsSync(pkgPath)) {
      const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { version?: string };
      if (parsed.version) return parsed.version;
    }
  } catch {}
  return '1.0.0';
}

function getPythonVersion(): string {
  try {
    const r = spawnSync('python', ['--version'], { encoding: 'utf-8', timeout: 4000 });
    return (r.stdout || r.stderr || '').trim() || 'Not detected on PATH';
  } catch {
    return 'Not detected on PATH';
  }
}

export async function generateLocalDiagnosticReport(): Promise<DiagnosticReport> {
  const settings = await getAppSettings().catch(() => undefined);
  const stats = await getHistoryStats().catch(() => null);
  const engines = await EngineRegistry.getInstance().getEngineInfos().catch(() => []);
  const perf = computePerformanceProfile(settings);
  const paths = resolveStoragePaths();

  return {
    generatedAt: new Date().toISOString(),
    appVersion: getAppVersion(),
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    nodeVersion: process.version,
    electronVersion: process.versions.electron || 'N/A',
    pythonVersion: getPythonVersion(),
    storagePaths: {
      userDataDir: paths.userDataDir,
      dbFilePath: getDatabaseFilePath() || paths.dbFilePath,
      logsDir: paths.logsDir,
      tempDir: paths.tempDir,
      modelsDir: paths.modelsDir
    },
    historyTotalRecords: stats?.totalOperations || 0,
    performanceProfile: perf,
    engines: engines.map((e) => ({
      id: e.id,
      name: e.name,
      available: e.isAvailable,
      status: e.dependencyStatus,
      message: e.dependencyMessage
    }))
  };
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) {
      return (pa[i] || 0) - (pb[i] || 0);
    }
  }
  return 0;
}

export async function checkForUpdatesOnline(): Promise<{
  success: boolean;
  currentVersion: string;
  latestVersion?: string;
  updateAvailable?: boolean;
  releaseUrl?: string;
  error?: string;
}> {
  const currentVersion = getAppVersion();
  return new Promise((resolve) => {
    const req = https.request(
      'https://api.github.com/repos/atram-06/FileForge/releases/latest',
      {
        method: 'GET',
        timeout: 5000,
        headers: {
          'User-Agent': `FileForge/${currentVersion}`,
          Accept: 'application/vnd.github+json'
        }
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            if (res.statusCode && res.statusCode >= 400) {
              resolve({
                success: false,
                currentVersion,
                error: `GitHub API returned status ${res.statusCode}`
              });
              return;
            }
            const parsed = JSON.parse(body) as { tag_name?: string; html_url?: string };
            const latest = parsed.tag_name || currentVersion;
            resolve({
              success: true,
              currentVersion,
              latestVersion: latest,
              updateAvailable: compareSemver(latest, currentVersion) > 0,
              releaseUrl: parsed.html_url || 'https://github.com/atram-06/FileForge/releases'
            });
          } catch (err: unknown) {
            resolve({
              success: false,
              currentVersion,
              error: err instanceof Error ? err.message : 'Invalid response from update server'
            });
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({
        success: false,
        currentVersion,
        error: 'Update check timed out (Device may be offline)'
      });
    });
    req.on('error', (err) => {
      resolve({
        success: false,
        currentVersion,
        error: `Offline or unreachable (${err.message})`
      });
    });
    req.end();
  });
}
