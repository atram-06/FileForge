import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppSettings, HistoryQueryOptions, HistoryRecord, HistoryStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  History,
  FolderOpen,
  Trash2,
  CheckCircle2,
  XCircle,
  Search,
  HardDrive,
  Timer,
  Zap,
  ExternalLink,
  RotateCcw,
  Eye,
  Download,
  Upload,
  Ban,
  X,
  AlertTriangle
} from 'lucide-react';

interface HistoryViewProps {
  onRepeatOperation?: (record: HistoryRecord) => void;
  onNotify?: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onRepeatOperation, onNotify }) => {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [stats, setStats] = useState<HistoryStats | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters & Sorting
  const [searchFilter, setSearchFilter] = useState('');
  const [operationFilter, setOperationFilter] = useState('all');
  const [formatFilter, setFormatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed' | 'cancelled'>('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | '30d' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<HistoryQueryOptions['sortBy']>('newest');

  // Selection & Detail Modal
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [detailRecord, setDetailRecord] = useState<HistoryRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    if (window.fileForge) {
      try {
        const query: HistoryQueryOptions = {
          search: searchFilter || undefined,
          operation: operationFilter !== 'all' ? operationFilter : undefined,
          format: formatFilter !== 'all' ? formatFilter : undefined,
          status: statusFilter,
          dateRange,
          startDate: dateRange === 'custom' && customStartDate ? new Date(customStartDate).getTime() : undefined,
          endDate:
            dateRange === 'custom' && customEndDate
              ? new Date(customEndDate).getTime() + 24 * 60 * 60 * 1000 - 1
              : undefined,
          sortBy
        };

        const [histData, statsData, settingsData] = await Promise.all([
          window.fileForge.getHistory(query),
          window.fileForge.getHistoryStats ? window.fileForge.getHistoryStats() : Promise.resolve(null),
          window.fileForge.getSettings ? window.fileForge.getSettings() : Promise.resolve(null)
        ]);

        setRecords(histData || []);
        if (statsData) setStats(statsData);
        if (settingsData) setSettings(settingsData);
      } catch (err) {
        console.error('Failed to load history:', err);
      }
    }
    setLoading(false);
  }, [searchFilter, operationFilter, formatFilter, statusFilter, dateRange, customStartDate, customEndDate, sortBy]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableOperations = useMemo(() => {
    const set = new Set<string>(records.map((r) => r.operationName).filter(Boolean));
    return Array.from(set).sort();
  }, [records]);

  const availableFormats = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.sourceFormat) set.add(r.sourceFormat.toLowerCase());
      if (r.targetFormat) set.add(r.targetFormat.toLowerCase());
    }
    return Array.from(set).sort();
  }, [records]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === records.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(records.map((r) => r.id)));
    }
  };

  const handleDeleteOne = async (id: string) => {
    if (!window.fileForge?.deleteHistoryRecord) return;
    await window.fileForge.deleteHistoryRecord(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    await loadData();
    onNotify?.('History record removed. Original and output files were preserved.', 'info');
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || !window.fileForge?.deleteHistoryRecords) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected history record(s)? Original files and outputs will NOT be deleted.`)) {
      return;
    }
    await window.fileForge.deleteHistoryRecords(Array.from(selectedIds));
    setSelectedIds(new Set());
    await loadData();
    onNotify?.('Selected history records deleted.', 'info');
  };

  const handleClear = async () => {
    if (window.confirm('Clear ALL local history logs? Your original files and converted outputs will NOT be deleted.')) {
      if (window.fileForge) {
        await window.fileForge.clearHistory();
        setSelectedIds(new Set());
        await loadData();
        onNotify?.('All local history records cleared.', 'info');
      }
    }
  };

  const handleOpenFile = async (targetPath: string) => {
    if (!window.fileForge?.openFile) return;
    const res = await window.fileForge.openFile(targetPath);
    if (!res.success) {
      onNotify?.(res.error || 'Could not open output file.', 'error');
    }
  };

  const handleOpenFolder = async (targetPath: string) => {
    if (!window.fileForge) return;
    const ok = await window.fileForge.openPathInExplorer(targetPath);
    if (!ok) {
      onNotify?.('File location no longer exists on disk.', 'error');
    }
  };

  const handleExport = async (format: 'csv' | 'json') => {
    if (!window.fileForge?.exportHistory) return;
    const res = await window.fileForge.exportHistory(format, {
      search: searchFilter || undefined,
      operation: operationFilter !== 'all' ? operationFilter : undefined,
      format: formatFilter !== 'all' ? formatFilter : undefined,
      status: statusFilter,
      dateRange,
      sortBy
    });
    if (res.success) {
      onNotify?.(`Exported ${res.count} record(s) to ${res.filePath}`, 'success');
    } else if (res.error && res.error !== 'Export cancelled') {
      onNotify?.(res.error, 'error');
    }
  };

  const handleBackup = async () => {
    if (!window.fileForge?.backupHistory) return;
    const res = await window.fileForge.backupHistory();
    if (res.success) {
      onNotify?.(`Backed up ${res.count} record(s) to ${res.filePath}`, 'success');
    } else if (res.error && res.error !== 'Backup cancelled') {
      onNotify?.(res.error, 'error');
    }
  };

  const handleRestore = async () => {
    if (!window.fileForge?.restoreHistory) return;
    const res = await window.fileForge.restoreHistory();
    if (res.success) {
      await loadData();
      onNotify?.(`Restored ${res.importedCount} new record(s) from backup (${res.totalInBackup} total in backup).`, 'success');
    } else if (res.error && res.error !== 'Restore cancelled') {
      onNotify?.(res.error, 'error');
    }
  };

  const handleToggleTracking = async () => {
    if (!window.fileForge?.updateSettings || !settings) return;
    const updated = await window.fileForge.updateSettings({
      historyTrackingEnabled: !settings.historyTrackingEnabled
    });
    setSettings(updated);
    onNotify?.(
      updated.historyTrackingEnabled ? 'Local history tracking enabled.' : 'Local history tracking paused.',
      'info'
    );
  };

  const handleRetentionChange = async (days: number) => {
    if (!window.fileForge?.updateSettings) return;
    const updated = await window.fileForge.updateSettings({ historyRetentionDays: days });
    setSettings(updated);
    await loadData();
    onNotify?.(days === 0 ? 'History retention set to Keep Forever.' : `History retention set to ${days} days.`, 'info');
  };

  const totalOps = stats?.totalOperations ?? records.length;
  const successRate =
    totalOps > 0 ? Math.round(((stats?.successfulOperations ?? 0) / totalOps) * 100) : 100;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Local Activity & Conversion History</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Device-specific SQLite audit trail inside FileForge. Zero cloud sync, zero external tracking.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleBackup}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup</span>
          </button>
          <button
            type="button"
            onClick={handleRestore}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore</span>
          </button>
          {records.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Tracking & Retention Control Bar */}
      {settings && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white border border-slate-200 text-xs">
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={handleToggleTracking}
              className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                settings.historyTrackingEnabled ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
              title="Toggle local history tracking"
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-xs transform transition-transform ${
                  settings.historyTrackingEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="font-semibold text-slate-700">
              {settings.historyTrackingEnabled
                ? 'Local history tracking is active'
                : 'History tracking is disabled (new operations will not be logged)'}
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-slate-500 font-medium">Retention:</span>
            <select
              value={settings.historyRetentionDays}
              onChange={(e) => handleRetentionChange(Number(e.target.value))}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              <option value={0}>Keep Forever</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
              <option value={365}>365 Days</option>
            </select>
          </div>
        </div>
      )}

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">Total Operations</p>
            <p className="text-base font-black text-slate-900">
              {totalOps}{' '}
              <span className="text-[11px] font-medium text-slate-400">
                ({stats?.dailyCount ?? 0}d / {stats?.weeklyCount ?? 0}w / {stats?.monthlyCount ?? 0}m)
              </span>
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">Success Rate</p>
            <p className="text-base font-black text-slate-900">
              {successRate}%{' '}
              <span className="text-[11px] font-medium text-slate-400">
                ({stats?.failedOperations ?? 0} fail, {stats?.cancelledOperations ?? 0} canc)
              </span>
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">Storage Saved</p>
            <p className="text-base font-black text-slate-900">{formatFileSize(stats?.storageSavedBytes ?? 0)}</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-slate-400 uppercase font-bold">Avg Duration</p>
            <p className="text-base font-black text-slate-900">{((stats?.avgDurationMs ?? 0) / 1000).toFixed(2)}s</p>
          </div>
        </div>
      </div>

      {/* Filters & Bulk Actions Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search filename, operation, or format..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <select
            value={operationFilter}
            onChange={(e) => setOperationFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Operations</option>
            {availableOperations.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>

          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 uppercase"
          >
            <option value="all">All Formats</option>
            {availableFormats.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'success' | 'failed' | 'cancelled')}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as 'all' | 'today' | '7d' | '30d' | 'custom')}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="custom">Custom Range</option>
            </select>

            {dateRange === 'custom' && (
              <div className="flex items-center space-x-2 text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs"
                />
              </div>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as HistoryQueryOptions['sortBy'])}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="size_desc">Sort: Largest Input</option>
              <option value="saved_desc">Sort: Most Storage Saved</option>
              <option value="duration_desc">Sort: Longest Duration</option>
              <option value="name_asc">Sort: Filename (A-Z)</option>
            </select>
          </div>

          {selectedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBulkDelete}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selected ({selectedIds.size})</span>
            </button>
          )}
        </div>
      </div>

      {/* Content Table or Empty State */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading local records...</div>
      ) : records.length === 0 ? (
        <div className="p-14 text-center rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3">
          <History className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="text-base font-bold text-slate-800">No Matching History Records</h2>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Operations executed inside FileForge will appear here with full metrics, settings, and quick actions.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-100 text-[10px] text-slate-400 uppercase font-bold">
                <tr>
                  <th className="py-3 px-3 w-8">
                    <input
                      type="checkbox"
                      checked={records.length > 0 && selectedIds.size === records.length}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Operation</th>
                  <th className="py-3 px-3">Input &rarr; Output</th>
                  <th className="py-3 px-3">Formats</th>
                  <th className="py-3 px-3">Sizes / Saved</th>
                  <th className="py-3 px-3">Duration</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(r.id)}
                        onChange={() => toggleSelect(r.id)}
                      />
                    </td>
                    <td className="py-3 px-3 font-sans">
                      {r.status === 'success' ? (
                        <span className="inline-flex items-center space-x-1 text-emerald-600 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Success</span>
                        </span>
                      ) : r.status === 'cancelled' ? (
                        <span className="inline-flex items-center space-x-1 text-amber-600 font-semibold">
                          <Ban className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Cancelled</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-rose-600 font-semibold" title={r.errorMessage}>
                          <XCircle className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Failed</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-sans font-semibold text-slate-700">
                      <div>{r.operationName}</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        {new Date(r.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-sans max-w-[220px]">
                      <div className="truncate font-medium text-slate-800" title={r.inputPath}>
                        {r.inputFileName}
                      </div>
                      <div className="truncate text-[11px] text-slate-400" title={r.outputPath}>
                        {r.outputFileName || (r.errorMessage ? r.errorMessage : '—')}
                      </div>
                    </td>
                    <td className="py-3 px-3 uppercase text-[11px] text-indigo-600 font-bold">
                      {r.sourceFormat} &rarr; {r.targetFormat}
                    </td>
                    <td className="py-3 px-3 text-[11px] text-slate-500">
                      <div>
                        {formatFileSize(r.originalSizeBytes)} &rarr; {formatFileSize(r.outputSizeBytes)}
                      </div>
                      {r.storageSavedBytes > 0 && (
                        <div className="text-emerald-600 font-semibold">
                          Saved {formatFileSize(r.storageSavedBytes)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-[11px] text-slate-500">
                      {(r.durationMs / 1000).toFixed(2)}s
                    </td>
                    <td className="py-3 px-3 text-right font-sans">
                      <div className="flex items-center justify-end space-x-1">
                        <button
                          type="button"
                          onClick={() => setDetailRecord(r)}
                          className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer"
                          title="View operation details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {r.outputPath && r.status === 'success' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenFile(r.outputPath)}
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 cursor-pointer"
                              title="Open converted file"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenFolder(r.outputPath)}
                              className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 cursor-pointer"
                              title="Open file location"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {onRepeatOperation && r.inputPath && (
                          <button
                            type="button"
                            onClick={() => onRepeatOperation(r)}
                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 cursor-pointer"
                            title={r.status === 'failed' ? 'Retry failed operation' : 'Repeat operation'}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteOne(r.id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 cursor-pointer"
                          title="Delete history record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Operation Details Modal */}
      {detailRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{detailRecord.operationName}</h3>
                <p className="text-[11px] font-mono text-slate-400">ID: {detailRecord.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400">Status</p>
                <p className="font-bold text-slate-800 capitalize mt-0.5">{detailRecord.status}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400">App Version / Engine</p>
                <p className="font-bold text-slate-800 mt-0.5">
                  v{detailRecord.appVersion || '0.3.2'} • {detailRecord.engineId}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400">Start Time</p>
                <p className="font-mono text-[11px] text-slate-700 mt-0.5">
                  {new Date(detailRecord.startedAt).toLocaleString()}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400">Completion / Duration</p>
                <p className="font-mono text-[11px] text-slate-700 mt-0.5">
                  {new Date(detailRecord.completedAt).toLocaleString()} ({detailRecord.durationMs} ms)
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400">Input Size &rarr; Output Size</p>
                <p className="font-bold text-slate-800 mt-0.5">
                  {formatFileSize(detailRecord.originalSizeBytes)} &rarr; {formatFileSize(detailRecord.outputSizeBytes)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400">Storage Saved</p>
                <p className="font-bold text-emerald-700 mt-0.5">
                  {formatFileSize(detailRecord.storageSavedBytes)}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400">Input Path</p>
                <p className="font-mono text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-100 break-all">
                  {detailRecord.inputPath}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400">Output Path</p>
                <p className="font-mono text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-100 break-all">
                  {detailRecord.outputPath || '—'}
                </p>
              </div>
              {detailRecord.settingsJson && (
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Operation Settings</p>
                  <pre className="font-mono text-[11px] bg-slate-50 p-2 rounded-lg border border-slate-100 overflow-x-auto">
                    {detailRecord.settingsJson}
                  </pre>
                </div>
              )}
              {detailRecord.errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-xs">{detailRecord.errorMessage}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
