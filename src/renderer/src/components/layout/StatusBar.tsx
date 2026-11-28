import React from 'react';
import { SystemStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { Cpu, HardDrive, ShieldCheck, Activity } from 'lucide-react';

interface StatusBarProps {
  stats: SystemStats | null;
  fileCount: number;
}

export const StatusBar: React.FC<StatusBarProps> = ({ stats, fileCount }) => {
  return (
    <footer className="h-8 bg-slate-950/90 backdrop-blur-md border-t border-slate-800/80 px-4 flex items-center justify-between text-[11px] text-slate-400 select-none z-20">
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <ShieldCheck className="w-3 h-3" />
          <span>100% Offline • Zero Egress</span>
        </div>
        <div className="w-px h-3.5 bg-slate-800" />
        <div className="flex items-center space-x-1">
          <span className="text-slate-400">Selected Queue:</span>
          <span className="px-1.5 py-0.2 rounded bg-slate-900 border border-slate-800 text-white font-mono font-semibold">
            {fileCount}
          </span>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {stats && (
          <>
            <div className="flex items-center space-x-1.5">
              <Cpu className="w-3 h-3 text-brand-400" />
              <span>{stats.cpuCores} Cores ({stats.cpuModel.split(' ')[0]})</span>
            </div>
            <div className="w-px h-3.5 bg-slate-800" />
            <div className="flex items-center space-x-2">
              <HardDrive className="w-3 h-3 text-indigo-400" />
              <span>
                RAM: {formatFileSize(stats.totalMemoryBytes - stats.freeMemoryBytes)} / {formatFileSize(stats.totalMemoryBytes)}
              </span>
              <div className="w-12 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    stats.memoryUsagePercent > 80 ? 'bg-amber-400' : 'bg-brand-500'
                  }`}
                  style={{ width: `${Math.min(stats.memoryUsagePercent, 100)}%` }}
                />
              </div>
            </div>
          </>
        )}
        <div className="w-px h-3.5 bg-slate-800" />
        <div className="flex items-center space-x-1 text-slate-400">
          <Activity className="w-3 h-3 text-brand-400" />
          <span className="font-semibold text-slate-300">FileForge v0.3.0</span>
          <span className="text-[10px] text-brand-400/80 font-mono">Production Ready</span>
        </div>
      </div>
    </footer>
  );
};
