import React, { useEffect, useState } from 'react';
import { AutomationTask, FileItem, WorkflowDefinition, WorkflowStep, WorkflowStepType } from '@shared/types';
import {
  Workflow,
  Play,
  Plus,
  Trash2,
  GripVertical,
  FolderOpen,
  Pause,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  Download,
  Upload,
  Save,
  ArrowUp,
  ArrowDown,
  X,
  Bell
} from 'lucide-react';

interface AutomationViewProps {
  files: FileItem[];
  onSelectFiles: () => Promise<void> | void;
  onNotify: (message: string, type: 'info' | 'success' | 'error') => void;
}

const STEP_PALETTE: Array<{ type: WorkflowStepType; label: string; defaultConfig: Record<string, unknown> }> = [
  { type: 'convert', label: 'Convert Format', defaultConfig: { targetFormat: 'pdf', mergePdf: true } },
  { type: 'pdf_merge', label: 'Merge PDFs', defaultConfig: {} },
  { type: 'pdf_compress', label: 'Compress PDF', defaultConfig: { level: 'medium' } },
  { type: 'image_compress', label: 'Compress Image', defaultConfig: { targetFormat: 'webp', quality: 82, stripMetadata: true } },
  { type: 'image_enhance', label: 'Enhance Image', defaultConfig: { autoEnhance: true } },
  { type: 'rename', label: 'Rename Output', defaultConfig: { template: 'output_{date}_{n}' } },
  { type: 'organize', label: 'Organize Folders', defaultConfig: { mode: 'by_type' } },
  { type: 'encrypt', label: 'Encrypt (AES-256)', defaultConfig: { password: '' } }
];

function makeNewWorkflow(): WorkflowDefinition {
  const now = Date.now();
  return {
    id: `wf-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: 'Custom Workflow',
    description: 'Automates local file processing steps offline.',
    watchEnabled: false,
    watchExtensions: ['jpg', 'png'],
    scheduleEnabled: false,
    scheduleIntervalMinutes: 30,
    notifyOnComplete: true,
    steps: [
      { id: `step-${now}-1`, type: 'convert', label: 'Convert to PDF', enabled: true, config: { targetFormat: 'pdf', mergePdf: true } },
      { id: `step-${now}-2`, type: 'pdf_compress', label: 'Compress PDF', enabled: true, config: { level: 'medium' } }
    ],
    createdAt: now,
    updatedAt: now
  };
}

export const AutomationView: React.FC<AutomationViewProps> = ({ files, onSelectFiles, onNotify }) => {
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<WorkflowDefinition>(makeNewWorkflow());
  const [tasks, setTasks] = useState<AutomationTask[]>([]);
  const [watchersPaused, setWatchersPaused] = useState(false);
  const [activeWatchCount, setActiveWatchCount] = useState(0);
  const [dragStepIndex, setDragStepIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    if (!window.fileForge?.getWorkflows) return;
    try {
      const [list, queueSnap] = await Promise.all([
        window.fileForge.getWorkflows(),
        window.fileForge.getAutomationQueue()
      ]);
      setWorkflows(list);
      if (list.length > 0 && (!selectedId || !list.some((w) => w.id === selectedId))) {
        setSelectedId(list[0].id);
        setDraft(structuredClone(list[0]));
      }
      setTasks(queueSnap.tasks);
      setWatchersPaused(queueSnap.watchersPaused);
      setActiveWatchCount(queueSnap.activeWatchCount);
    } catch {
      // Ignore load error
    }
  };

  useEffect(() => {
    void loadAll();
    if (window.fileForge?.onAutomationTaskEvent) {
      const unsub = window.fileForge.onAutomationTaskEvent((snap) => {
        setTasks(snap.tasks);
        setWatchersPaused(snap.watchersPaused);
        setActiveWatchCount(snap.activeWatchCount);
      });
      return () => unsub();
    }
  }, []);

  const handleSelectWorkflow = (wf: WorkflowDefinition) => {
    setSelectedId(wf.id);
    setDraft(structuredClone(wf));
  };

  const handleCreateNew = () => {
    const fresh = makeNewWorkflow();
    setSelectedId(fresh.id);
    setDraft(fresh);
  };

  const handleSave = async () => {
    if (!window.fileForge?.saveWorkflow) return;
    if (draft.watchEnabled && !draft.watchFolder) {
      onNotify('Select an explicit Watch Folder before enabling folder monitoring.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await window.fileForge.saveWorkflow(draft);
      setDraft(structuredClone(saved));
      setSelectedId(saved.id);
      await loadAll();
      onNotify(`Saved workflow "${saved.name}".`, 'success');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to save workflow', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.fileForge?.deleteWorkflow) return;
    await window.fileForge.deleteWorkflow(id);
    onNotify('Workflow deleted.', 'info');
    setSelectedId('');
    await loadAll();
  };

  const handleRunNow = async () => {
    if (!window.fileForge?.saveWorkflow || !window.fileForge?.runWorkflow) return;
    // Save edits first so Run Now executes current steps cleanly
    const saved = await window.fileForge.saveWorkflow(draft);
    await loadAll();
    const inputPaths = files.map((f) => f.path);
    const res = await window.fileForge.runWorkflow(saved.id, inputPaths.length > 0 ? inputPaths : undefined);
    if (res.success) {
      onNotify(`Queued workflow "${saved.name}" in background task queue.`, 'success');
    } else {
      onNotify(res.error || 'Select files or configure a watch folder first.', 'error');
    }
  };

  const pickFolder = async (field: 'watchFolder' | 'outputFolder') => {
    if (!window.fileForge?.selectOutputFolder) return;
    const picked = await window.fileForge.selectOutputFolder();
    if (picked) {
      setDraft((prev) => ({ ...prev, [field]: picked }));
    }
  };

  const addStep = (type: WorkflowStepType) => {
    const template = STEP_PALETTE.find((s) => s.type === type)!;
    const newStep: WorkflowStep = {
      id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: template.type,
      label: template.label,
      enabled: true,
      config: { ...template.defaultConfig }
    };
    setDraft((prev) => ({ ...prev, steps: [...prev.steps, newStep] }));
  };

  const reorderStep = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= draft.steps.length || fromIdx === toIdx) return;
    setDraft((prev) => {
      const next = [...prev.steps];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, steps: next };
    });
  };

  const updateStepConfig = (idx: number, key: string, value: unknown) => {
    setDraft((prev) => {
      const next = [...prev.steps];
      next[idx] = { ...next[idx], config: { ...next[idx].config, [key]: value } };
      return { ...prev, steps: next };
    });
  };

  const handleExportWorkflowJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.name.replace(/[^a-z0-9_-]+/gi, '_').toLowerCase()}.fileforge-workflow.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportWorkflowJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkflowDefinition;
        if (!Array.isArray(parsed.steps)) throw new Error('Invalid workflow JSON');
        setDraft({
          ...parsed,
          id: `wf-${Date.now()}`,
          isPreset: false,
          createdAt: Date.now(),
          updatedAt: Date.now()
        });
        onNotify(`Imported workflow "${parsed.name}". Save to persist locally.`, 'success');
      } catch {
        onNotify('Invalid workflow JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loopWarning =
    draft.watchFolder &&
    draft.outputFolder &&
    draft.watchFolder.replace(/[/\\]+$/, '').toLowerCase() ===
      draft.outputFolder.replace(/[/\\]+$/, '').toLowerCase();

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Workflow className="w-6 h-6 text-indigo-600" />
            Automation & Workflow Studio
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Build reusable drag-and-drop pipelines, monitor user-selected folders safely with loop protection, and run scheduled local tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              if (!window.fileForge?.toggleWatchersPaused) return;
              const res = await window.fileForge.toggleWatchersPaused(!watchersPaused);
              setWatchersPaused(res.paused);
              setActiveWatchCount(res.activeWatchCount);
              onNotify(res.paused ? 'Folder watchers paused.' : 'Folder watchers resumed.', 'info');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
              watchersPaused
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {watchersPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>
              {watchersPaused ? 'Watchers Paused' : `Active Watchers: ${activeWatchCount}`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCreateNew}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Workflow</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Presets & Saved Workflows */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Saved Workflows</h2>
              <label className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer flex items-center gap-1">
                <Upload className="w-3 h-3" />
                Import
                <input type="file" accept=".json" onChange={handleImportWorkflowJson} className="hidden" />
              </label>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {workflows.map((wf) => (
                <div
                  key={wf.id}
                  onClick={() => handleSelectWorkflow(wf)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    draft.id === wf.id
                      ? 'bg-indigo-50/70 border-indigo-400 shadow-xs'
                      : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900 leading-snug">{wf.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{wf.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center flex-wrap gap-1.5 mt-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-semibold">
                      {wf.steps.length} steps
                    </span>
                    {wf.watchEnabled && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                        Watching
                      </span>
                    )}
                    {wf.scheduleEnabled && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold">
                        Every {wf.scheduleIntervalMinutes}m
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-[11px] text-slate-600 space-y-1.5">
            <p className="font-bold text-slate-800">Selected Input Queue: {files.length} file(s)</p>
            <p className="text-slate-500">
              Workflows run on the currently loaded files OR files inside the explicitly configured Watch Folder.
            </p>
            <button
              type="button"
              onClick={() => void onSelectFiles()}
              className="mt-1 w-full py-1.5 px-3 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Add Files to Workspace
            </button>
          </div>
        </div>

        {/* Center: Visual Drag-and-Drop Builder & Watcher Config */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Workflow Name</label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm font-semibold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Description</label>
                <input
                  type="text"
                  value={draft.description}
                  onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Drag-and-drop Pipeline Steps */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Pipeline Steps (Drag to Reorder)
                </h3>
                <span className="text-[11px] text-slate-400">{draft.steps.length} configured</span>
              </div>

              <div className="space-y-2">
                {draft.steps.map((step, idx) => (
                  <div
                    key={step.id}
                    draggable
                    onDragStart={() => setDragStepIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragStepIndex !== null) {
                        reorderStep(dragStepIndex, idx);
                        setDragStepIndex(null);
                      }
                    }}
                    className={`p-3 rounded-lg border bg-slate-50/70 space-y-2 transition-all ${
                      dragStepIndex === idx ? 'border-indigo-500 opacity-70' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GripVertical className="w-4 h-4 text-slate-400 cursor-grab" />
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <input
                          type="checkbox"
                          checked={step.enabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDraft((prev) => {
                              const next = [...prev.steps];
                              next[idx] = { ...next[idx], enabled: checked };
                              return { ...prev, steps: next };
                            });
                          }}
                          className="accent-indigo-600"
                        />
                        <span className="text-xs font-bold text-slate-800">{step.label}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => reorderStep(idx, idx - 1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move step up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => reorderStep(idx, idx + 1)}
                          disabled={idx === draft.steps.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move step down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, steps: prev.steps.filter((_, i) => i !== idx) }))
                          }
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove step"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Step Parameters */}
                    <div className="pl-7 flex flex-wrap items-center gap-2 text-xs">
                      {step.type === 'convert' && (
                        <>
                          <label className="text-[11px] text-slate-500">Target:</label>
                          <select
                            value={String(step.config.targetFormat || 'pdf')}
                            onChange={(e) => updateStepConfig(idx, 'targetFormat', e.target.value)}
                            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs font-semibold"
                          >
                            <option value="pdf">PDF</option>
                            <option value="webp">WEBP</option>
                            <option value="jpg">JPG</option>
                            <option value="png">PNG</option>
                            <option value="docx">DOCX</option>
                            <option value="txt">TXT</option>
                            <option value="mp3">MP3</option>
                            <option value="wav">WAV</option>
                            <option value="mp4">MP4</option>
                            <option value="zip">ZIP</option>
                          </select>
                          <label className="flex items-center gap-1 text-[11px] text-slate-600 ml-2">
                            <input
                              type="checkbox"
                              checked={Boolean(step.config.mergePdf)}
                              onChange={(e) => updateStepConfig(idx, 'mergePdf', e.target.checked)}
                            />
                            Merge multi-images into 1 PDF
                          </label>
                        </>
                      )}

                      {step.type === 'pdf_compress' && (
                        <>
                          <label className="text-[11px] text-slate-500">Level:</label>
                          <select
                            value={String(step.config.level || 'medium')}
                            onChange={(e) => updateStepConfig(idx, 'level', e.target.value)}
                            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs font-semibold"
                          >
                            <option value="low">Low (Max Quality)</option>
                            <option value="medium">Medium (Balanced)</option>
                            <option value="high">High (Smallest Size)</option>
                          </select>
                        </>
                      )}

                      {step.type === 'image_compress' && (
                        <>
                          <label className="text-[11px] text-slate-500">Format:</label>
                          <select
                            value={String(step.config.targetFormat || 'webp')}
                            onChange={(e) => updateStepConfig(idx, 'targetFormat', e.target.value)}
                            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                          >
                            <option value="webp">WEBP</option>
                            <option value="jpg">JPG</option>
                            <option value="png">PNG</option>
                          </select>
                          <label className="text-[11px] text-slate-500">Quality:</label>
                          <input
                            type="number"
                            min={10}
                            max={100}
                            value={Number(step.config.quality || 82)}
                            onChange={(e) => updateStepConfig(idx, 'quality', Number(e.target.value))}
                            className="w-16 px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                          />
                        </>
                      )}

                      {step.type === 'rename' && (
                        <div className="flex items-center gap-2 w-full">
                          <label className="text-[11px] text-slate-500 shrink-0">Template:</label>
                          <input
                            type="text"
                            value={String(step.config.template || '{name}_{date}_{n}')}
                            onChange={(e) => updateStepConfig(idx, 'template', e.target.value)}
                            className="flex-1 px-2 py-1 border border-slate-300 rounded bg-white text-xs font-mono"
                            placeholder="{name}_{date}_{n}"
                          />
                        </div>
                      )}

                      {step.type === 'organize' && (
                        <>
                          <label className="text-[11px] text-slate-500">Rule:</label>
                          <select
                            value={String(step.config.mode || 'by_type')}
                            onChange={(e) => updateStepConfig(idx, 'mode', e.target.value)}
                            className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                          >
                            <option value="by_type">By Category (Documents/Images/Audio)</option>
                            <option value="by_date">By Year-Month (YYYY-MM)</option>
                          </select>
                        </>
                      )}

                      {step.type === 'encrypt' && (
                        <div className="flex items-center gap-2 w-full">
                          <label className="text-[11px] text-slate-500 shrink-0">AES Password:</label>
                          <input
                            type="password"
                            value={String(step.config.password || '')}
                            onChange={(e) => updateStepConfig(idx, 'password', e.target.value)}
                            className="flex-1 px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                            placeholder="Min 4 characters"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Step Palette */}
              <div className="pt-2">
                <p className="text-[11px] font-semibold text-slate-500 mb-1.5">Add Pipeline Step:</p>
                <div className="flex flex-wrap gap-1.5">
                  {STEP_PALETTE.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => addStep(item.type)}
                      className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold border border-slate-200 cursor-pointer"
                    >
                      + {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Folder Monitoring & Schedule Section */}
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Scoped Folder Watcher & Schedule
              </h3>

              <div className="grid grid-cols-1 gap-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={draft.watchFolder || ''}
                    placeholder="No watched folder selected (explicit opt-in required)"
                    className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => void pickFolder('watchFolder')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Watch Folder
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={draft.outputFolder || ''}
                    placeholder="Default Output: Downloads/FileForge/Automation"
                    className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => void pickFolder('outputFolder')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Output Folder
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Allowed Watch Extensions (comma separated)
                  </label>
                  <input
                    type="text"
                    value={(draft.watchExtensions || []).join(', ')}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        watchExtensions: e.target.value
                          .split(',')
                          .map((s) => s.trim().replace(/^\./, '').toLowerCase())
                          .filter(Boolean)
                      }))
                    }
                    placeholder="jpg, png, pdf"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {loopWarning && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-800 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Loop Prevention Active: Output folder matches Watch folder. FileForge will isolate outputs into <code>_FileForge_Output</code> and ignore generated signatures to prevent infinite loops.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.watchEnabled}
                    onChange={(e) => setDraft((p) => ({ ...p, watchEnabled: e.target.checked }))}
                    className="accent-indigo-600"
                  />
                  <span>Monitor Folder</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.scheduleEnabled}
                    onChange={(e) => setDraft((p) => ({ ...p, scheduleEnabled: e.target.checked }))}
                    className="accent-indigo-600"
                  />
                  <span>Schedule (min):</span>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={draft.scheduleIntervalMinutes || 30}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, scheduleIntervalMinutes: Math.max(1, Number(e.target.value)) }))
                    }
                    className="w-12 px-1 py-0.5 bg-white border border-slate-300 rounded text-xs"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.notifyOnComplete}
                    onChange={(e) => setDraft((p) => ({ ...p, notifyOnComplete: e.target.checked }))}
                    className="accent-indigo-600"
                  />
                  <Bell className="w-3.5 h-3.5 text-slate-500" />
                  <span>Notify</span>
                </label>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportWorkflowJson}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
                {workflows.some((w) => w.id === draft.id) && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(draft.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Delete
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Workflow'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleRunNow()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Now</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Background Task Queue */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Background Task Queue</h2>
              <button
                type="button"
                onClick={async () => {
                  if (window.fileForge?.clearCompletedAutomationTasks) {
                    await window.fileForge.clearCompletedAutomationTasks();
                    await loadAll();
                  }
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Clear Completed
              </button>
            </div>

            {tasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                No automation tasks queued yet. Run a workflow or drop matching files into a watched folder.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto">
                {tasks.map((task) => (
                  <div key={task.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{task.workflowName}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Trigger: <span className="font-semibold capitalize">{task.trigger}</span> ·{' '}
                          {task.inputFiles.length} input(s)
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full flex items-center gap-1 ${
                          task.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-700'
                            : task.status === 'failed' || task.status === 'cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {task.status === 'completed' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : task.status === 'failed' || task.status === 'cancelled' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {task.status}
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          task.status === 'failed' ? 'bg-rose-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>

                    {task.currentStep && (
                      <p className="text-[11px] text-slate-600 truncate">{task.currentStep}</p>
                    )}
                    {task.error && (
                      <p className="text-[11px] text-rose-600 break-words">{task.error}</p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {(task.status === 'queued' || task.status === 'running') && (
                        <button
                          type="button"
                          onClick={() => void window.fileForge?.cancelAutomationTask(task.id)}
                          className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          Cancel
                        </button>
                      )}
                      {task.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => void window.fileForge?.retryAutomationTask(task.id)}
                          className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Retry
                        </button>
                      )}
                      {task.outputPaths.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void window.fileForge?.openPathInExplorer(task.outputPaths[0])}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                        >
                          <FolderOpen className="w-3 h-3" />
                          Show Output
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
