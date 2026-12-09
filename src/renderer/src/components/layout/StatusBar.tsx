import React from 'react';
import { SystemStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { Cpu, HardDrive, ShieldCheck } from 'lucide-react';

interface StatusBarProps {
  stats: SystemStats | null;
  fileCount: number;
}

export const StatusBar: React.FC<StatusBarProps> = ({ stats, fileCount }) => {
  return (
    <footer className="h-7 bg-white border-t border-slate-200 px-4 flex items-center justify-between text-[11px] text-slate-500 select-none z-20 shrink-0">
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-1.5 text-emerald-600 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>100% Offline • Zero Egress</span>
        </div>
        <div className="w-px h-3 bg-slate-200" />
        <div className="flex items-center space-x-1">
          <span>Selected Queue:</span>
          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-800 font-mono font-bold">
            {fileCount}
          </span>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {stats && (
          <>
            <div className="flex items-center space-x-1.5">
              <Cpu className="w-3 h-3 text-indigo-500" />
              <span>{stats.cpuCores} Cores ({stats.cpuModel.split(' ')[0]})</span>
            </div>
            <div className="w-px h-3 bg-slate-200" />
            <div className="flex items-center space-x-1.5">
              <HardDrive className="w-3 h-3 text-purple-500" />
              <span>
                RAM: {stats.memoryUsagePercent}% used ({formatFileSize(stats.totalMemoryBytes - stats.freeMemoryBytes)} / {formatFileSize(stats.totalMemoryBytes)})
              </span>
            </div>
          </>
        )}
        <div className="w-px h-3 bg-slate-200" />
        <span className="font-semibold text-slate-600">FileForge v{stats?.appVersion || '0.8.0'}</span>
      </div>
    </footer>
  );
};
