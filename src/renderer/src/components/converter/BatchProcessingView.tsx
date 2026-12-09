import React, { useEffect, useRef, useState } from 'react';
import { FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  Layers,
  Play,
  Pause,
  RotateCcw,
  Trash2,
  XCircle,
  CheckCircle2,
  FolderOpen,
  ExternalLink,
  UploadCloud,
  Ban
} from 'lucide-react';

interface BatchTask {
  id: string;
  file: FileItem;
  targetFormat: string;
  jobId?: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  stage: string;
  outputPath?: string;
  error?: string;
}

interface BatchProcessingViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
}

export const BatchProcessingView: React.FC<BatchProcessingViewProps> = ({ files, onSelectFiles }) => {
  const [tasks, setTasks] = useState<BatchTask[]>([]);
  const [targetFormat, setTargetFormat] = useState('pdf');
  const [outputDir, setOutputDir] = useState('');
  const [overwriteMode, setOverwriteMode] = useState<'rename' | 'overwrite'>('rename');
  const [isPaused, setIsPaused] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const pausedRef = useRef(false);
  pausedRef.current = isPaused;
  const jobWaiters = useRef<Map<string, (data: { success: boolean; outputPath?: string; error?: string; cancelled?: boolean }) => void>>(new Map());

  useEffect(() => {
    setTasks((prev) => {
      const existingFileIds = new Set(prev.map((t) => t.file.id));
      const additions: BatchTask[] = files
        .filter((f) => !existingFileIds.has(f.id))
        .map((f) => ({
          id: `batch_${f.id}`,
          file: f,
          targetFormat,
          status: 'queued',
          progress: 0,
          stage: 'Queued'
        }));
      return [...prev, ...additions];
    });
  }, [files]);

  useEffect(() => {
    if (!window.fileForge?.onConversionProgress) return;
    const unsub = window.fileForge.onConversionProgress((data) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.jobId === data.jobId
            ? {
                ...t,
                progress: data.progress,
                stage: data.status,
                outputPath: data.outputPath || t.outputPath,
                error: data.error,
                status: data.cancelled
                  ? 'cancelled'
                  : data.error
                  ? 'failed'
                  : data.progress === 100
                  ? 'completed'
                  : 'running'
              }
            : t
        )
      );

      if (data.progress === 100 || data.error || data.cancelled) {
        const resolver = jobWaiters.current.get(data.jobId);
        if (resolver) {
          jobWaiters.current.delete(data.jobId);
          resolver({
            success: data.progress === 100 && !data.error && !data.cancelled,
            outputPath: data.outputPath,
            error: data.error,
            cancelled: data.cancelled
          });
        }
      }
    });
    return () => unsub();
  }, []);

  const runOneTask = async (task: BatchTask) => {
    if (!window.fileForge) return;
    const resp = await window.fileForge.startConversion({
      file: task.file,
      targetFormat: task.targetFormat || targetFormat,
      options: {
        outputDir: outputDir || undefined,
        overwriteMode
      }
    });

    if (!resp.success) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, status: 'failed', error: resp.error || 'Failed to start job', stage: 'Failed' } : t
        )
      );
      return;
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, jobId: resp.jobId, status: 'running', progress: 5, stage: 'Starting...' } : t))
    );

    await new Promise<void>((resolve) => {
      jobWaiters.current.set(resp.jobId, () => resolve());
    });
  };

  const handleStartBatch = async () => {
    if (isRunning) return;
    if (overwriteMode === 'overwrite') {
      const ok = window.confirm('Overwrite mode is enabled. Existing output files with the same name may be replaced. Continue?');
      if (!ok) return;
    }
    setIsRunning(true);
    setIsPaused(false);

    const snapshot = tasks.filter((t) => t.status === 'queued');
    for (const task of snapshot) {
      while (pausedRef.current) {
        await new Promise((r) => setTimeout(r, 250));
      }
      await runOneTask(task);
    }

    setIsRunning(false);
  };

  const handleCancelTask = async (task: BatchTask) => {
    if (task.jobId && window.fileForge?.cancelConversion) {
      await window.fileForge.cancelConversion(task.jobId);
    }
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: 'cancelled', stage: 'Cancelled by user' } : t))
    );
  };

  const handleRetryTask = async (task: BatchTask) => {
    const resetTask: BatchTask = { ...task, status: 'queued', progress: 0, error: undefined, stage: 'Retrying...' };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? resetTask : t)));
    await runOneTask(resetTask);
  };

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const failedCount = tasks.filter((t) => t.status === 'failed').length;
  const overallProgress =
    tasks.length > 0 ? Math.round(tasks.reduce((acc, t) => acc + (t.status === 'completed' ? 100 : t.progress), 0) / tasks.length) : 0;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Layers className="w-3 h-3" />
            <span>Multi-File Queue</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Batch Processing</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Queue multiple files with real per-task progress, pause/resume, cancellation, retry, and duplicate filename handling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSelectFiles}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>+ Add Files</span>
          </button>

          <select
            value={targetFormat}
            onChange={(e) => {
              const fmt = e.target.value;
              setTargetFormat(fmt);
              setTasks((prev) => prev.map((t) => (t.status === 'queued' ? { ...t, targetFormat: fmt } : t)));
            }}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
          >
            <option value="pdf">Target: PDF</option>
            <option value="docx">Target: DOCX</option>
            <option value="txt">Target: TXT</option>
            <option value="png">Target: PNG</option>
            <option value="jpg">Target: JPG</option>
            <option value="webp">Target: WEBP</option>
            <option value="mp3">Target: MP3</option>
            <option value="wav">Target: WAV</option>
            <option value="mp4">Target: MP4</option>
            <option value="zip">Target: ZIP</option>
          </select>

          <button
            type="button"
            onClick={async () => {
              const dir = await window.fileForge?.selectOutputFolder();
              if (dir) setOutputDir(dir);
            }}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
          >
            {outputDir ? 'Custom Destination Set' : 'Destination Folder'}
          </button>

          <select
            value={overwriteMode}
            onChange={(e) => setOverwriteMode(e.target.value as 'rename' | 'overwrite')}
            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="rename">Auto-Rename Duplicates (_1)</option>
            <option value="overwrite">Overwrite With Confirmation</option>
          </select>
        </div>
      </div>

      {/* Overall Batch Progress & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-slate-800">
            Overall Progress: {overallProgress}% • {completedCount} Completed • {failedCount} Failed • {tasks.length} Total
          </div>
          <div className="flex items-center space-x-2">
            {isRunning && (
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 font-bold cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'Resume Queue' : 'Pause Queue'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isRunning || tasks.filter((t) => t.status === 'queued').length === 0}
              onClick={handleStartBatch}
              className="flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Batch</span>
            </button>
          </div>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-indigo-600 transition-all" style={{ width: `${overallProgress}%` }} />
        </div>
      </div>

      {/* Queue List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {tasks.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No files in batch queue. Click "+ Add Files" to queue files for offline batch processing.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tasks.map((task) => (
              <div key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    {task.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    {task.status === 'failed' && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                    {task.status === 'cancelled' && <Ban className="w-4 h-4 text-amber-600 shrink-0" />}
                    <span className="font-bold text-slate-800 truncate">{task.file.name}</span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                      {task.file.extension} &rarr; {task.targetFormat}
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]">{formatFileSize(task.file.size)}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-40 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${task.status === 'failed' ? 'bg-rose-500' : 'bg-indigo-600'}`}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500">{task.error || task.stage}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  {task.outputPath && task.status === 'completed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => window.fileForge?.openFile(task.outputPath!)}
                        className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer"
                        title="Open output"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => window.fileForge?.openPathInExplorer(task.outputPath!)}
                        className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 cursor-pointer"
                        title="Open folder"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  {(task.status === 'running' || task.status === 'queued') && isRunning && (
                    <button
                      type="button"
                      onClick={() => handleCancelTask(task)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  {(task.status === 'failed' || task.status === 'cancelled') && (
                    <button
                      type="button"
                      onClick={() => handleRetryTask(task)}
                      className="p-1.5 rounded-lg bg-amber-50 text-amber-700 cursor-pointer"
                      title="Retry"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {task.status !== 'running' && (
                    <button
                      type="button"
                      onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Remove from queue"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
