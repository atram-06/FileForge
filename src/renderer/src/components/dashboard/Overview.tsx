import React, { useEffect, useState } from 'react';
import { FileItem, HistoryRecord, HistoryStats, ModuleId, PresetItem, SystemStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import logoImg from '@/assets/logo.png';
import {
  Zap,
  ShieldCheck,
  Cpu,
  Sparkles,
  ArrowRight,
  FileText,
  ScanText,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Code2,
  Clock,
  Check,
  XCircle,
  Ban,
  HardDrive,
  TrendingUp
} from 'lucide-react';

interface OverviewProps {
  files: FileItem[];
  presets: PresetItem[];
  searchQuery: string;
  stats: SystemStats | null;
  onAddFiles: (files: FileItem[]) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onSelectFiles: () => void;
  onConvert: (sourceFmt?: string, targetFmt?: string) => void;
  onSelectStudio: (id: ModuleId) => void;
}

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const Overview: React.FC<OverviewProps> = ({
  files,
  onSelectFiles,
  onConvert,
  onSelectStudio,
  stats
}) => {
  const [quickSource, setQuickSource] = useState('PDF');
  const [quickTarget, setQuickTarget] = useState('DOCX');
  const [recentHistory, setRecentHistory] = useState<HistoryRecord[]>([]);
  const [historyStats, setHistoryStats] = useState<HistoryStats | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDashboardData() {
      if (!window.fileForge) return;
      try {
        const [records, statsRes] = await Promise.all([
          window.fileForge.getHistory({ limit: 6 }),
          window.fileForge.getHistoryStats ? window.fileForge.getHistoryStats() : Promise.resolve(null)
        ]);
        if (active) {
          if (Array.isArray(records)) setRecentHistory(records);
          if (statsRes) setHistoryStats(statsRes);
        }
      } catch {
        // Ignore history fetch errors in preview
      }
    }
    loadDashboardData();
    return () => {
      active = false;
    };
  }, [files.length]);

  const totalOps = historyStats?.totalOperations ?? recentHistory.length;
  const completedCount = historyStats?.successfulOperations ?? recentHistory.filter((r) => r.status === 'success').length;
  const failedCount = historyStats?.failedOperations ?? recentHistory.filter((r) => r.status === 'failed').length;
  const cancelledCount = historyStats?.cancelledOperations ?? recentHistory.filter((r) => r.status === 'cancelled').length;
  const storageSaved = historyStats?.storageSavedBytes ?? 0;
  const filesEnhanced = historyStats?.filesEnhanced ?? 0;
  const latestItems = recentHistory.slice(0, 5);
  const maxDaily = Math.max(1, ...(historyStats?.dailySeries.map((d) => d.count) ?? [1]));

  const ramUsed = stats ? stats.totalMemoryBytes - stats.freeMemoryBytes : 8 * 1024 * 1024 * 1024;
  const ramTotal = stats ? stats.totalMemoryBytes : 16 * 1024 * 1024 * 1024;
  const ramPercent = stats ? stats.memoryUsagePercent : 50;
  const cpuCores = stats ? stats.cpuCores : 8;

  // 8 Specialized Studios shown in mockup View 1
  const specializedStudios = [
    {
      id: 'documents' as ModuleId,
      name: 'Document Studio',
      desc: 'Convert & process documents',
      icon: FileText,
      color: 'bg-blue-50 text-blue-600 border-blue-100'
    },
    {
      id: 'ocr-studio' as ModuleId,
      name: 'OCR Studio',
      desc: 'Extract text from files & images',
      icon: ScanText,
      color: 'bg-purple-50 text-purple-600 border-purple-100'
    },
    {
      id: 'images' as ModuleId,
      name: 'Image Studio',
      desc: 'Edit, convert & optimize images',
      icon: ImageIcon,
      color: 'bg-emerald-50 text-emerald-600 border-emerald-100'
    },
    {
      id: 'videos' as ModuleId,
      name: 'Video Studio',
      desc: 'Transcode, compress & extract',
      icon: Film,
      color: 'bg-rose-50 text-rose-600 border-rose-100'
    },
    {
      id: 'audio' as ModuleId,
      name: 'Audio Studio',
      desc: 'Convert & process audio files',
      icon: Music,
      color: 'bg-amber-50 text-amber-600 border-amber-100'
    },
    {
      id: 'archives' as ModuleId,
      name: 'Archive Studio',
      desc: 'Create, extract & secure archives',
      icon: Archive,
      color: 'bg-orange-50 text-orange-600 border-orange-100'
    },
    {
      id: 'developer-tools' as ModuleId,
      name: 'Developer Studio',
      desc: 'JSON, XML, YAML & code tools',
      icon: Code2,
      color: 'bg-indigo-50 text-indigo-600 border-indigo-100'
    },
    {
      id: 'ai-studio' as ModuleId,
      name: 'Offline AI Studio',
      desc: 'Chat with local documents (RAG)',
      icon: Sparkles,
      color: 'bg-pink-50 text-pink-600 border-pink-100'
    }
  ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      {/* 1. Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-50/80 via-purple-50/50 to-white dark:from-indigo-950/70 dark:via-slate-900 dark:to-slate-900 border border-indigo-100/80 dark:border-indigo-500/25 p-6 md:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="max-w-2xl space-y-3">
            {/* Top pill */}
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-indigo-100/70 text-indigo-700 text-xs font-semibold">
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Zero Cloud Uploads • 100% Offline Processing</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Universal Offline File Processing &{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400">
                AI Studio
              </span>
            </h1>

            <p className="text-xs md:text-sm text-slate-600 leading-relaxed max-w-xl">
              Convert, compress, edit, secure and automate documents, images, video, audio and code directly on your local CPU/GPU. No accounts, zero cloud telemetry, infinite conversions.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-slate-600">
              <div className="flex items-center space-x-1.5 text-emerald-600">
                <ShieldCheck className="w-4 h-4" />
                <span>Zero Telemetry</span>
              </div>
              <span className="text-slate-300">•</span>
              <div className="flex items-center space-x-1.5 text-indigo-600">
                <Cpu className="w-4 h-4" />
                <span>Local Hardware Engines</span>
              </div>
              <span className="text-slate-300">•</span>
              <div className="flex items-center space-x-1.5 text-purple-600">
                <Sparkles className="w-4 h-4" />
                <span>15 Specialized Offline Studios</span>
              </div>
            </div>
          </div>

          {/* Right Hero Graphic & Action Buttons */}
          <div className="flex flex-col items-center md:items-end space-y-3 shrink-0">
            <img
              src={logoImg}
              alt="FileForge"
              className="w-24 h-24 rounded-2xl object-cover shadow-xl shadow-indigo-500/25 mb-1"
            />

            <div className="flex flex-row md:flex-col gap-2 w-full sm:w-auto">
              <button
                onClick={onSelectFiles}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-all hover:scale-[1.02] cursor-pointer text-center"
              >
                Add Local Files
              </button>
              <button
                onClick={() => onSelectStudio('universal-converter')}
                className="px-5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium transition-all text-center"
              >
                Explore Presets
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Middle Row: Quick Convert & Your System (Local) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Quick Convert */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
              <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 fill-current" />
              </div>
              <span>Quick Convert</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Convert files instantly with a simple flow.</p>
          </div>

          <div className="flex items-center space-x-2 mt-4">
            <select
              value={quickSource}
              onChange={(e) => setQuickSource(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
            >
              <option value="PDF">PDF</option>
              <option value="DOCX">DOCX</option>
              <option value="PNG">PNG</option>
              <option value="JPG">JPG</option>
              <option value="MP4">MP4</option>
            </select>

            <span className="text-slate-400 font-bold">&rarr;</span>

            <select
              value={quickTarget}
              onChange={(e) => setQuickTarget(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
            >
              <option value="DOCX">DOCX</option>
              <option value="PDF">PDF</option>
              <option value="TXT">TXT</option>
              <option value="WEBP">WEBP</option>
              <option value="MP3">MP3</option>
            </select>

            <button
              onClick={() => {
                if (files.length === 0) {
                  onSelectFiles();
                } else {
                  onConvert(quickSource, quickTarget);
                }
              }}
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold shadow-xs transition-all hover:scale-[1.01] cursor-pointer"
            >
              Convert
            </button>
          </div>
        </div>

        {/* Your System (Local) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
              <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Cpu className="w-3.5 h-3.5" />
              </div>
              <span>Your System (Local)</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/60 text-emerald-700 text-[10px] font-bold">
              100% Offline Processing
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[10px] uppercase font-bold text-slate-400">RAM Usage</p>
              <p className="text-xs font-bold text-slate-800 mt-0.5">
                {ramPercent}% ({formatFileSize(ramUsed)} / {formatFileSize(ramTotal)})
              </p>
              <div className="w-full h-1.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full"
                  style={{ width: `${Math.min(ramPercent, 100)}%` }}
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400">CPU Cores</p>
                <p className="text-xs font-bold text-slate-800 mt-0.5">{cpuCores} Cores (Local)</p>
              </div>
              <p className="text-[10px] text-emerald-600 font-medium">Native Speed Engine</p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Specialized Studios Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm font-bold text-slate-900">
            <div className="w-2 h-2 rounded-full bg-indigo-600" />
            <span>Specialized Studios</span>
          </div>
          <button
            onClick={() => onSelectStudio('universal-converter')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 transition-colors flex items-center space-x-1 cursor-pointer"
          >
            <span>View All Studios</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {specializedStudios.map((st) => {
            const Icon = st.icon;
            return (
              <div
                key={st.id}
                onClick={() => onSelectStudio(st.id)}
                className="group p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-300 hover:shadow-card cursor-pointer transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className={`w-9 h-9 rounded-xl ${st.color} border flex items-center justify-center mb-3 group-hover:scale-105 transition-transform`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {st.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    {st.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Bottom Row: Recent Activity & Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Activity Table (2 Cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>Recent Activity</span>
            </div>
            <button
              onClick={() => onSelectStudio('history')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View Full History
            </button>
          </div>

          <div className="overflow-x-auto">
            {latestItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No local conversions recorded on this device yet. Select a file to start processing offline.
              </div>
            ) : (
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-[10px] text-slate-400 uppercase font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-3">File</th>
                    <th className="py-2.5 px-3">Engine</th>
                    <th className="py-2.5 px-3">Output</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 font-medium text-slate-800 truncate max-w-[180px]" title={item.inputFileName}>
                        {item.inputFileName}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                          {item.operationName || item.sourceFormat.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700 uppercase text-[11px]">
                        {item.sourceFormat} &rarr; {item.targetFormat}
                      </td>
                      <td className="py-3 px-3">
                        {item.status === 'success' ? (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            <Check className="w-3 h-3" />
                            <span>Completed</span>
                          </span>
                        ) : item.status === 'cancelled' ? (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                            <Ban className="w-3 h-3" />
                            <span>Cancelled</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                            <XCircle className="w-3 h-3" />
                            <span>Failed</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-400">
                        {formatRelativeTime(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Quick Stats & Device Activity (1 Col) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                <span>Device Activity Stats</span>
              </div>
              <span className="text-[10px] font-semibold text-slate-400">Queue: {files.length}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">Real SQLite metrics from this device only.</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100">
              <p className="text-sm font-extrabold text-indigo-700">{totalOps}</p>
              <p className="text-[10px] text-indigo-600 font-medium">Total Ops</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
              <p className="text-sm font-extrabold text-emerald-700">{completedCount}</p>
              <p className="text-[10px] text-emerald-600 font-medium">Converted ({filesEnhanced} Enh.)</p>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-100">
              <p className="text-sm font-extrabold text-rose-700">{failedCount}</p>
              <p className="text-[10px] text-rose-600 font-medium">Failed ({cancelledCount} Canc.)</p>
            </div>
            <div className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-100">
              <div className="flex items-center space-x-1">
                <HardDrive className="w-3 h-3 text-purple-600" />
                <p className="text-sm font-extrabold text-purple-700">{formatFileSize(storageSaved)}</p>
              </div>
              <p className="text-[10px] text-purple-600 font-medium">Storage Saved</p>
            </div>
          </div>

          {/* Daily / Weekly / Monthly Breakdown */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
            <div>
              <p className="text-xs font-bold text-slate-800">{historyStats?.dailyCount ?? 0}</p>
              <p className="text-[10px] text-slate-400">Today</p>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800">{historyStats?.weeklyCount ?? 0}</p>
              <p className="text-[10px] text-slate-400">7 Days</p>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-800">{historyStats?.monthlyCount ?? 0}</p>
              <p className="text-[10px] text-slate-400">30 Days</p>
            </div>
          </div>

          {/* 7-Day Activity Mini Chart & Top Tools */}
          {historyStats && historyStats.dailySeries.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-end justify-between h-10 gap-1">
                {historyStats.dailySeries.map((day) => (
                  <div key={day.date} className="flex-1 flex flex-col items-center justify-end h-full" title={`${day.date}: ${day.count} ops`}>
                    <div
                      className="w-full rounded-t bg-indigo-500/80 min-h-[2px]"
                      style={{ height: `${Math.max(8, Math.round((day.count / maxDaily) * 100))}%` }}
                    />
                  </div>
                ))}
              </div>
              {historyStats.frequentlyUsedTools.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {historyStats.frequentlyUsedTools.slice(0, 3).map((t) => (
                    <span
                      key={`${t.operationName}-${t.engineId}`}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium"
                    >
                      {t.operationName} ({t.count})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
