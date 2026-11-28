import React from 'react';
import { SystemStats } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { Cpu, HardDrive, WifiOff } from 'lucide-react';

interface StatusBarProps {
  stats: SystemStats | null;
  fileCount: number;
}

export const StatusBar: React.FC<StatusBarProps> = ({ stats, fileCount }) => {
  return (
    <footer className="h-7 bg-slate-950 border-t border-slate-800 px-4 flex items-center justify-between text-[11px] text-slate-400 select-none">
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-1.5 text-emerald-400">
          <WifiOff className="w-3 h-3" />
          <span>Zero External Egress</span>
        </div>
        <div className="w-px h-3 bg-slate-800" />
        <div>
          Files Selected: <span className="text-white font-medium">{fileCount}</span>
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {stats && (
          <>
            <div className="flex items-center space-x-1.5">
              <Cpu className="w-3 h-3 text-brand-400" />
              <span>{stats.cpuCores} Cores ({stats.cpuModel.split(' ')[0]})</span>
            </div>
            <div className="w-px h-3 bg-slate-800" />
            <div className="flex items-center space-x-1.5">
              <HardDrive className="w-3 h-3 text-indigo-400" />
              <span>
                RAM: {stats.memoryUsagePercent}% used ({formatFileSize(stats.totalMemoryBytes - stats.freeMemoryBytes)} / {formatFileSize(stats.totalMemoryBytes)})
              </span>
            </div>
          </>
        )}
        <div className="w-px h-3 bg-slate-800" />
        <span className="text-slate-400">FileForge Foundation v0.0.1</span>
      </div>
    </footer>
  );
};
