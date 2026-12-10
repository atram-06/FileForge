import React, { useEffect, useState } from 'react';
import { DiagnosticReport } from '@shared/types';
import logoImg from '@/assets/logo.png';
import {
  RefreshCw,
  FileDown,
  Bug,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ExternalLink
} from 'lucide-react';

interface AboutViewProps {
  onNotify: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const AboutView: React.FC<AboutViewProps> = ({ onNotify }) => {
  const [report, setReport] = useState<DiagnosticReport | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<{
    success: boolean;
    currentVersion: string;
    latestVersion?: string;
    updateAvailable?: boolean;
    releaseUrl?: string;
    error?: string;
  } | null>(null);

  const loadDiagnostics = async () => {
    if (!window.fileForge?.getDiagnosticReport) return;
    try {
      const r = await window.fileForge.getDiagnosticReport();
      setReport(r);
    } catch {}
  };

  useEffect(() => {
    void loadDiagnostics();
  }, []);

  const handleCheckUpdates = async () => {
    if (!window.fileForge?.checkForUpdates) return;
    setCheckingUpdate(true);
    try {
      const res = await window.fileForge.checkForUpdates();
      setUpdateInfo(res);
      if (res.success) {
        onNotify(
          res.updateAvailable
            ? `Update available: ${res.latestVersion} (Current: v${res.currentVersion})`
            : `You are running the latest version (v${res.currentVersion}).`,
          'info'
        );
      } else {
        onNotify(res.error || 'Could not reach GitHub releases (offline mode).', 'info');
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleExportReport = async () => {
    if (!window.fileForge?.exportDiagnosticReport) return;
    const res = await window.fileForge.exportDiagnosticReport();
    if (res.success && res.filePath) {
      onNotify(`Diagnostic report saved to ${res.filePath}`, 'success');
    } else if (res.error) {
      onNotify(res.error, 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3.5">
          <img
            src={logoImg}
            alt="FileForge logo"
            className="w-11 h-11 rounded-xl object-cover shadow-md shadow-indigo-500/20 shrink-0"
          />
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              About FileForge & Local Diagnostics
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Application version details, privacy-safe local diagnostic export, bug reporting guide, and optional GitHub update check.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdates()}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
            <span>Check for Updates</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportReport()}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Save Diagnostic Report</span>
          </button>
        </div>
      </div>

      {updateInfo && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
            updateInfo.updateAvailable
              ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <span>
            {updateInfo.success
              ? updateInfo.updateAvailable
                ? `New version available: ${updateInfo.latestVersion} (installed: v${updateInfo.currentVersion})`
                : `FileForge v${updateInfo.currentVersion} is up to date.`
              : `Update check skipped/offline: ${updateInfo.error}`}
          </span>
          {updateInfo.releaseUrl && (
            <button
              type="button"
              onClick={() => void window.fileForge?.openExternalUrl(updateInfo.releaseUrl!)}
              className="font-bold text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              View Release <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Runtime Summary</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Version:</span>
              <span className="font-bold text-slate-900">v{report?.appVersion || '1.0.0'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">OS / Arch:</span>
              <span className="font-semibold text-slate-800">{report?.platform || 'Windows'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Node / Electron:</span>
              <span className="font-mono text-slate-700">
                {report?.nodeVersion || 'N/A'} / {report?.electronVersion || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Python Runtime:</span>
              <span className="font-mono text-slate-700">{report?.pythonVersion || 'N/A'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Local History Rows:</span>
              <span className="font-bold text-slate-900">{report?.historyTotalRecords ?? 0}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 text-[11px] text-emerald-700 flex items-start gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Diagnostic reports contain environment telemetry only—zero user documents, history file paths, or passwords are included.</span>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Registered Offline Engines Status</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(report?.engines || []).map((eng) => (
              <div key={eng.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div className="truncate pr-2">
                  <p className="font-bold text-slate-800 truncate">{eng.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{eng.message || eng.status}</p>
                </div>
                {eng.available ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                )}
              </div>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Bug className="w-4 h-4 text-rose-600" />
              Bug Reporting Instructions
            </h3>
            <p className="text-slate-600">
              1. Click <strong>Save Diagnostic Report</strong> above to export a privacy-safe JSON environment snapshot.
              <br />
              2. Attach the diagnostic JSON and reproduction steps on GitHub Issues (do not upload confidential input files).
            </p>
            <button
              type="button"
              onClick={() => void window.fileForge?.openExternalUrl('https://github.com/atram-06/FileForge/issues')}
              className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Open FileForge GitHub Issues <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
