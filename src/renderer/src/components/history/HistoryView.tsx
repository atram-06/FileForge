import React, { useEffect, useState } from 'react';
import { HistoryRecord } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  History,
  FolderOpen,
  Trash2,
  CheckCircle2,
  XCircle,
  Search,
  Check,
  HardDrive,
  Timer,
  Zap,
  Copy
} from 'lucide-react';

export const HistoryView: React.FC = () => {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchFilter, setSearchFilter] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    if (window.fileForge) {
      try {
        const data = await window.fileForge.getHistory();
        setRecords(data || []);
      } catch (err) {
        console.error('Failed to load history:', err);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleClear = async () => {
    if (window.confirm('Are you sure you want to clear all conversion history logs?')) {
      if (window.fileForge) {
        await window.fileForge.clearHistory();
        setRecords([]);
      }
    }
  };

  const handleOpenFolder = (targetPath: string) => {
    if (window.fileForge) {
      window.fileForge.openPathInExplorer(targetPath);
    }
  };

  const handleCopyPath = (path: string, id: string) => {
    navigator.clipboard.writeText(path);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredRecords = records.filter((r) => {
    if (!searchFilter) return true;
    const q = searchFilter.toLowerCase();
    return (
      r.inputFileName.toLowerCase().includes(q) ||
      (r.outputFileName && r.outputFileName.toLowerCase().includes(q)) ||
      r.sourceFormat.toLowerCase().includes(q) ||
      r.targetFormat.toLowerCase().includes(q)
    );
  });

  const totalProcessedBytes = records.reduce((acc, r) => acc + (r.originalSizeBytes || 0), 0);
  const totalSuccess = records.filter((r) => r.status === 'success').length;
  const avgDurationMs =
    records.length > 0 ? records.reduce((acc, r) => acc + (r.durationMs || 0), 0) / records.length : 0;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-400">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Local Conversion History</h1>
            <p className="text-xs text-slate-400">
              Audit trail and output locator for your local conversions. Zero cloud sync.
            </p>
          </div>
        </div>

        {records.length > 0 && (
          <button
            onClick={handleClear}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 text-xs font-medium transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Metrics Row */}
      {records.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Total Runs</p>
              <p className="text-lg font-black text-white">{records.length}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Success Rate</p>
              <p className="text-lg font-black text-white">
                {records.length > 0 ? `${Math.round((totalSuccess / records.length) * 100)}%` : '100%'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Processed</p>
              <p className="text-lg font-black text-white">{formatFileSize(totalProcessedBytes)}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center space-x-3">
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-semibold">Avg Speed</p>
              <p className="text-lg font-black text-white">{(avgDurationMs / 1000).toFixed(2)}s</p>
            </div>
          </div>
        </div>
      )}

      {/* Search / Filter Input */}
      {records.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search records by name or format..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full bg-slate-900/80 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-brand-500 transition-colors"
          />
        </div>
      )}

      {/* Content Table or Empty State */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading local records...</div>
      ) : records.length === 0 ? (
        <div className="p-14 text-center rounded-2xl bg-slate-900/50 border border-slate-800/80 space-y-3">
          <History className="w-10 h-10 text-slate-600 mx-auto" />
          <h2 className="text-base font-bold text-slate-200">No Conversion History Yet</h2>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            All your local conversions will be logged here with metrics, sizes and direct links to open files in Windows Explorer.
          </p>
        </div>
      ) : (
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl backdrop-blur-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 border-b border-slate-800 text-[11px] text-slate-400 uppercase font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Input File</th>
                  <th className="py-3.5 px-4">Output File</th>
                  <th className="py-3.5 px-4">Conversion</th>
                  <th className="py-3.5 px-4">Size</th>
                  <th className="py-3.5 px-4">Time</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      {r.status === 'success' ? (
                        <span className="flex items-center space-x-1.5 text-emerald-400 font-semibold font-sans">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Success</span>
                        </span>
                      ) : (
                        <span className="flex items-center space-x-1.5 text-rose-400 font-semibold font-sans">
                          <XCircle className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Failed</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 truncate max-w-[180px] font-sans font-medium text-slate-200" title={r.inputPath}>
                      {r.inputFileName}
                    </td>
                    <td className="py-3.5 px-4 truncate max-w-[180px] font-sans text-slate-300" title={r.outputPath}>
                      {r.outputFileName || '—'}
                    </td>
                    <td className="py-3.5 px-4 uppercase text-[11px] text-brand-400 font-bold">
                      {r.sourceFormat} &rarr; {r.targetFormat}
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-400">
                      {formatFileSize(r.outputSizeBytes || r.originalSizeBytes)}
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-slate-400">
                      {(r.durationMs / 1000).toFixed(2)}s
                    </td>
                    <td className="py-3.5 px-4 text-right font-sans">
                      <div className="flex items-center justify-end space-x-1.5">
                        {r.outputPath && (
                          <>
                            <button
                              onClick={() => handleCopyPath(r.outputPath, r.id)}
                              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors"
                              title="Copy full path"
                            >
                              {copiedId === r.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => handleOpenFolder(r.outputPath)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-brand-500/10 hover:bg-brand-500/20 border border-brand-500/20 text-brand-400 text-[11px] font-semibold transition-colors"
                            >
                              <FolderOpen className="w-3 h-3" />
                              <span>Explorer</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
