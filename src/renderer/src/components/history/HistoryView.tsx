import React, { useEffect, useState } from 'react';
import { HistoryRecord } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { History, FolderOpen, Trash2, CheckCircle2, XCircle } from 'lucide-react';

export const HistoryView: React.FC = () => {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);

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
    if (window.fileForge) {
      await window.fileForge.clearHistory();
      setRecords([]);
    }
  };

  const handleOpenFolder = (targetPath: string) => {
    if (window.fileForge) {
      window.fileForge.openPathInExplorer(targetPath);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <History className="w-5 h-5 text-brand-400" />
          <h2 className="text-base font-bold text-white">Local Conversion History</h2>
        </div>
        {records.length > 0 && (
          <button
            onClick={handleClear}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading local records...</div>
      ) : records.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <History className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-300">No Conversion History Yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            All your offline file conversions will be logged here locally with output paths and duration metrics.
          </p>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/80 border-b border-slate-800 text-[11px] text-slate-400 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Input File</th>
                <th className="py-3 px-4">Output File</th>
                <th className="py-3 px-4">Conversion</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {records.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-4">
                    {r.status === 'success' ? (
                      <span className="flex items-center space-x-1 text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span className="text-[11px]">Success</span>
                      </span>
                    ) : (
                      <span className="flex items-center space-x-1 text-rose-400">
                        <XCircle className="w-3.5 h-3.5" />
                        <span className="text-[11px]">Failed</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 truncate max-w-[180px] font-sans" title={r.inputPath}>
                    {r.inputFileName}
                  </td>
                  <td className="py-3 px-4 truncate max-w-[180px] font-sans" title={r.outputPath}>
                    {r.outputFileName}
                  </td>
                  <td className="py-3 px-4 uppercase text-[11px] text-brand-400 font-bold">
                    {r.sourceFormat} &rarr; {r.targetFormat}
                  </td>
                  <td className="py-3 px-4 text-[11px] text-slate-400">
                    {formatFileSize(r.outputSizeBytes || r.originalSizeBytes)}
                  </td>
                  <td className="py-3 px-4 text-[11px] text-slate-400">
                    {(r.durationMs / 1000).toFixed(2)}s
                  </td>
                  <td className="py-3 px-4 text-right font-sans">
                    {r.outputPath && (
                      <button
                        onClick={() => handleOpenFolder(r.outputPath)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] transition-colors"
                      >
                        <FolderOpen className="w-3 h-3 text-brand-400" />
                        <span>Show</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
