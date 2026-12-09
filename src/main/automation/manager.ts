import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AutomationTask,
  FileItem,
  WorkflowDefinition,
  WorkflowStep
} from '../../shared/types';
import { EngineRegistry } from '../../../engines/registry';
import { resolveOutputPath } from '../../../engines/base';
import {
  addHistoryRecord,
  getAppSettings,
  getAutomationWorkflows,
  saveAutomationWorkflow
} from '../db';
import { resolveStoragePaths } from '../storage/paths';

const IGNORED_TEMP_EXTENSIONS = new Set(['tmp', 'part', 'crdownload', 'swp', 'lock', 'fftmp']);

function toFileItem(filePath: string): FileItem {
  const stat = fs.statSync(filePath);
  const name = path.basename(filePath);
  const ext = path.extname(name).replace('.', '').toLowerCase();
  return {
    id: `auto-${crypto.randomUUID()}`,
    name,
    path: path.resolve(filePath),
    size: stat.size,
    extension: ext,
    lastModified: stat.mtimeMs,
    status: 'idle'
  };
}

function classifyOrganizeFolder(filePath: string, mode: 'by_type' | 'by_date'): string {
  if (mode === 'by_date') {
    const d = new Date(fs.statSync(filePath).mtimeMs || Date.now());
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  }
  const ext = path.extname(filePath).replace('.', '').toLowerCase();
  if (['pdf', 'docx', 'doc', 'txt', 'md', 'html', 'xlsx', 'csv', 'pptx'].includes(ext)) return 'Documents';
  if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'gif', 'svg', 'ico'].includes(ext)) return 'Images';
  if (['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus'].includes(ext)) return 'Audio';
  if (['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'flv'].includes(ext)) return 'Video';
  if (['zip', 'tar', 'gz', '7z', 'rar'].includes(ext)) return 'Archives';
  if (ext === 'ffenc') return 'Encrypted';
  return 'Other';
}

function formatRenameFilename(template: string, originalPath: string, index: number): string {
  const ext = path.extname(originalPath).replace('.', '');
  const base = path.basename(originalPath, ext ? `.${ext}` : '');
  const now = new Date();
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const raw = (template || '{name}_{n}')
    .replace(/\{name\}/gi, base)
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{n\}/gi, String(index + 1))
    .replace(/[<>:"/\\|?*]+/g, '_');

  const hasExt = path.extname(raw).length > 0;
  return ext && !hasExt ? `${raw}.${ext}` : raw;
}

function sendDesktopNotification(title: string, body: string): void {
  try {
    // Only invoke Electron Notification when running in Electron main process
    if (process.versions?.electron) {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { Notification } = require('electron');
      if (Notification && typeof Notification.isSupported === 'function' && Notification.isSupported()) {
        new Notification({ title, body, silent: false }).show();
      }
    }
  } catch {
    // Safe no-op in headless/test environments
  }
}

export class AutomationManager {
  private static instance: AutomationManager;
  private tasks: AutomationTask[] = [];
  private controllers = new Map<string, AbortController>();
  private isProcessingQueue = false;
  private watchersPaused = false;
  private watchers = new Map<string, fs.FSWatcher>();
  private watchDebounceTimers = new Map<string, NodeJS.Timeout>();
  private pendingWatchFiles = new Map<string, Set<string>>();
  private processedSignatures = new Map<string, string>();
  private generatedOutputPaths = new Set<string>();
  private schedulerTimer: NodeJS.Timeout | null = null;
  private listeners = new Set<() => void>();

  private constructor() {}

  public static getInstance(): AutomationManager {
    if (!AutomationManager.instance) {
      AutomationManager.instance = new AutomationManager();
    }
    return AutomationManager.instance;
  }

  public onQueueChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emitQueueChange(): void {
    for (const cb of this.listeners) {
      try {
        cb();
      } catch {
        // Ignore subscriber error
      }
    }
  }

  public getQueueSnapshot(): {
    tasks: AutomationTask[];
    watchersPaused: boolean;
    activeWatchCount: number;
  } {
    return {
      tasks: [...this.tasks].sort((a, b) => b.createdAt - a.createdAt),
      watchersPaused: this.watchersPaused,
      activeWatchCount: this.watchers.size
    };
  }

  public clearCompletedTasks(): number {
    const before = this.tasks.length;
    this.tasks = this.tasks.filter((t) => t.status === 'queued' || t.status === 'running');
    const removed = before - this.tasks.length;
    if (removed > 0) this.emitQueueChange();
    return removed;
  }

  public cancelTask(taskId: string): boolean {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) return false;
    const ctrl = this.controllers.get(taskId);
    if (ctrl) {
      ctrl.abort();
    }
    if (task.status === 'queued') {
      task.status = 'cancelled';
      task.completedAt = Date.now();
      task.currentStep = 'Cancelled before start';
      this.emitQueueChange();
      return true;
    }
    return Boolean(ctrl);
  }

  public async enqueueWorkflow(
    workflow: WorkflowDefinition,
    inputFiles: string[],
    trigger: AutomationTask['trigger'] = 'manual'
  ): Promise<AutomationTask> {
    const validFiles = inputFiles
      .map((p) => path.resolve(p))
      .filter((p) => fs.existsSync(p) && fs.statSync(p).isFile());

    const task: AutomationTask = {
      id: `task-${crypto.randomUUID()}`,
      workflowId: workflow.id,
      workflowName: workflow.name,
      trigger,
      inputFiles: validFiles,
      status: validFiles.length === 0 ? 'failed' : 'queued',
      progress: 0,
      currentStep: validFiles.length === 0 ? 'No valid input files provided' : 'Queued',
      outputPaths: [],
      error: validFiles.length === 0 ? 'No valid input files found to process' : undefined,
      createdAt: Date.now()
    };

    this.tasks.unshift(task);
    if (this.tasks.length > 100) {
      this.tasks = this.tasks.slice(0, 100);
    }
    this.emitQueueChange();

    if (task.status === 'queued') {
      void this.processQueue(workflow);
    }
    return task;
  }

  public async retryTask(taskId: string): Promise<{ success: boolean; task?: AutomationTask; error?: string }> {
    const oldTask = this.tasks.find((t) => t.id === taskId);
    if (!oldTask) {
      return { success: false, error: 'Task not found' };
    }
    const workflows = await getAutomationWorkflows();
    const wf = workflows.find((w) => w.id === oldTask.workflowId);
    if (!wf) {
      return { success: false, error: 'Original workflow definition no longer exists' };
    }
    const retried = await this.enqueueWorkflow(wf, oldTask.inputFiles, 'manual');
    return { success: true, task: retried };
  }

  private async processQueue(fallbackWorkflow?: WorkflowDefinition): Promise<void> {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    try {
      while (true) {
        const nextTask = this.tasks.find((t) => t.status === 'queued');
        if (!nextTask) break;

        const workflows = await getAutomationWorkflows();
        const workflow =
          workflows.find((w) => w.id === nextTask.workflowId) ||
          (fallbackWorkflow && fallbackWorkflow.id === nextTask.workflowId ? fallbackWorkflow : undefined);

        if (!workflow) {
          nextTask.status = 'failed';
          nextTask.error = 'Workflow definition missing';
          nextTask.completedAt = Date.now();
          this.emitQueueChange();
          continue;
        }

        await this.executeTask(nextTask, workflow);
      }
    } finally {
      this.isProcessingQueue = false;
    }
  }

  /**
   * Executes all enabled steps of a workflow on `task.inputFiles` cleanly using a
   * temp staging directory for intermediate artifacts and writing only the final
   * step outputs into `outputFolder` (preventing folder-watcher infinite loops).
   */
  public async executeTask(task: AutomationTask, workflow: WorkflowDefinition): Promise<void> {
    const controller = new AbortController();
    this.controllers.set(task.id, controller);
    task.status = 'running';
    task.startedAt = Date.now();
    task.progress = 5;
    task.currentStep = 'Initializing workflow pipeline...';
    this.emitQueueChange();

    const registry = EngineRegistry.getInstance();
    const storagePaths = resolveStoragePaths();
    const taskTempDir = path.join(storagePaths.tempDir, `wf-${task.id}`);
    const finalOutputDir = path.resolve(
      workflow.outputFolder || path.join(storagePaths.defaultOutputDir, 'Automation')
    );
    fs.mkdirSync(taskTempDir, { recursive: true });
    fs.mkdirSync(finalOutputDir, { recursive: true });

    const enabledSteps = workflow.steps.filter((s) => s.enabled);
    if (enabledSteps.length === 0) {
      task.status = 'failed';
      task.error = 'Workflow has no enabled steps';
      task.completedAt = Date.now();
      this.controllers.delete(task.id);
      this.emitQueueChange();
      return;
    }

    let currentArtifacts = [...task.inputFiles];
    const totalInputBytes = currentArtifacts.reduce((acc, p) => acc + (fs.existsSync(p) ? fs.statSync(p).size : 0), 0);

    try {
      for (let stepIdx = 0; stepIdx < enabledSteps.length; stepIdx++) {
        if (controller.signal.aborted) {
          throw new Error('Workflow cancelled by user');
        }

        const step = enabledSteps[stepIdx];
        const isLastStep = stepIdx === enabledSteps.length - 1;
        const stepOutDir = isLastStep ? finalOutputDir : path.join(taskTempDir, `step-${stepIdx}`);
        fs.mkdirSync(stepOutDir, { recursive: true });

        task.currentStep = `Step ${stepIdx + 1}/${enabledSteps.length}: ${step.label || step.type}`;
        task.progress = Math.min(95, Math.round(((stepIdx + 0.25) / enabledSteps.length) * 90) + 5);
        this.emitQueueChange();

        currentArtifacts = await this.executeStep(step, currentArtifacts, stepOutDir, registry, controller.signal);

        if (currentArtifacts.length === 0) {
          throw new Error(`Step "${step.label || step.type}" produced no output files`);
        }

        // Register outputs so scoped watchers never re-process workflow outputs
        for (const outPath of currentArtifacts) {
          this.markGeneratedOutput(outPath);
        }
      }

      // If final artifacts are still in taskTempDir (e.g. a trailing rename or no-op), move them to finalOutputDir
      const persistedOutputs: string[] = [];
      for (const artPath of currentArtifacts) {
        const resolvedArt = path.resolve(artPath);
        if (resolvedArt.startsWith(path.resolve(taskTempDir))) {
          const destPath = resolveOutputPath(resolvedArt, '', path.extname(resolvedArt).replace('.', ''), {
            outputDir: finalOutputDir,
            outputFileName: path.basename(resolvedArt),
            overwriteMode: 'rename'
          });
          fs.copyFileSync(resolvedArt, destPath);
          this.markGeneratedOutput(destPath);
          persistedOutputs.push(destPath);
        } else {
          persistedOutputs.push(resolvedArt);
        }
      }

      task.outputPaths = persistedOutputs;
      task.status = 'completed';
      task.progress = 100;
      task.currentStep = `Completed (${persistedOutputs.length} output file${persistedOutputs.length === 1 ? '' : 's'})`;
      task.completedAt = Date.now();

      const totalOutBytes = persistedOutputs.reduce(
        (acc, p) => acc + (fs.existsSync(p) ? fs.statSync(p).size : 0),
        0
      );

      // Record operation history in SQLite
      try {
        await addHistoryRecord({
          id: task.id,
          operationName: `Workflow: ${workflow.name}`,
          inputFileName:
            task.inputFiles.length === 1
              ? path.basename(task.inputFiles[0])
              : `${task.inputFiles.length} files (${path.basename(task.inputFiles[0])})`,
          inputPath: task.inputFiles[0] || '',
          outputFileName: persistedOutputs[0] ? path.basename(persistedOutputs[0]) : '',
          outputPath: persistedOutputs[0] || '',
          engineId: 'automation',
          sourceFormat: path.extname(task.inputFiles[0] || '').replace('.', '').toLowerCase() || 'batch',
          targetFormat:
            path.extname(persistedOutputs[0] || '').replace('.', '').toLowerCase() || 'workflow',
          originalSizeBytes: totalInputBytes,
          outputSizeBytes: totalOutBytes,
          durationMs: task.completedAt - (task.startedAt || task.createdAt),
          startedAt: task.startedAt || task.createdAt,
          completedAt: task.completedAt,
          createdAt: task.completedAt,
          settingsJson: JSON.stringify({ workflowId: workflow.id, trigger: task.trigger, steps: enabledSteps.length }),
          status: 'success'
        });
      } catch {
        // Ignore history logging error
      }

      if (workflow.notifyOnComplete) {
        const settings = await getAppSettings().catch(() => null);
        if (!settings || settings.desktopNotificationsEnabled !== false) {
          sendDesktopNotification(
            `FileForge Workflow Completed`,
            `${workflow.name}: processed ${task.inputFiles.length} file(s) -> ${persistedOutputs.length} output(s).`
          );
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const cancelled = controller.signal.aborted || msg.toLowerCase().includes('cancelled');
      task.status = cancelled ? 'cancelled' : 'failed';
      task.error = msg;
      task.currentStep = cancelled ? 'Cancelled' : 'Failed';
      task.completedAt = Date.now();

      try {
        await addHistoryRecord({
          id: task.id,
          operationName: `Workflow: ${workflow.name}`,
          inputFileName: task.inputFiles[0] ? path.basename(task.inputFiles[0]) : 'Workflow Input',
          inputPath: task.inputFiles[0] || '',
          outputFileName: '',
          outputPath: '',
          engineId: 'automation',
          sourceFormat: path.extname(task.inputFiles[0] || '').replace('.', '').toLowerCase() || 'batch',
          targetFormat: 'workflow',
          originalSizeBytes: totalInputBytes,
          outputSizeBytes: 0,
          durationMs: task.completedAt - (task.startedAt || task.createdAt),
          startedAt: task.startedAt || task.createdAt,
          completedAt: task.completedAt,
          createdAt: task.completedAt,
          settingsJson: JSON.stringify({ workflowId: workflow.id, trigger: task.trigger }),
          status: cancelled ? 'cancelled' : 'failed',
          errorMessage: msg
        });
      } catch {
        // Ignore history error
      }

      if (!cancelled && workflow.notifyOnComplete) {
        const settings = await getAppSettings().catch(() => null);
        if (!settings || settings.desktopNotificationsEnabled !== false) {
          sendDesktopNotification(`FileForge Workflow Failed`, `${workflow.name}: ${msg}`);
        }
      }
    } finally {
      this.controllers.delete(task.id);
      try {
        fs.rmSync(taskTempDir, { recursive: true, force: true });
      } catch {
        // Ignore temp cleanup failure
      }
      this.emitQueueChange();
    }
  }

  private async executeStep(
    step: WorkflowStep,
    inputs: string[],
    stepOutDir: string,
    registry: EngineRegistry,
    abortSignal: AbortSignal
  ): Promise<string[]> {
    const cfg = step.config || {};

    if (step.type === 'convert') {
      const targetFormat = String(cfg.targetFormat || 'pdf').toLowerCase();
      const firstExt = path.extname(inputs[0]).replace('.', '').toLowerCase();

      // Multi-image merge into a single PDF
      const imageExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'bmp', 'tiff', 'gif']);
      if (targetFormat === 'pdf' && cfg.mergePdf && inputs.length > 1 && inputs.every((p) => imageExts.has(path.extname(p).replace('.', '').toLowerCase()))) {
        const imgEngine = registry.get('image-studio-engine');
        if (!imgEngine) throw new Error('Image engine not registered');
        const res = await imgEngine.convert(toFileItem(inputs[0]), 'pdf', {
          outputDir: stepOutDir,
          inputPaths: inputs,
          abortSignal
        });
        if (!res.success || !res.outputPath) throw new Error(res.error || 'Images to PDF failed');
        return [res.outputPath];
      }

      const outputs: string[] = [];
      for (const filePath of inputs) {
        const srcExt = path.extname(filePath).replace('.', '').toLowerCase() || firstExt;
        const engine = registry.findEngineFor(srcExt, targetFormat);
        if (!engine) {
          throw new Error(`No offline engine supports converting .${srcExt} to .${targetFormat}`);
        }
        const res = await engine.convert(toFileItem(filePath), targetFormat, {
          ...cfg,
          outputDir: stepOutDir,
          abortSignal
        });
        if (!res.success || !res.outputPath) {
          throw new Error(res.error || `Conversion failed for ${path.basename(filePath)}`);
        }
        outputs.push(res.outputPath);
      }
      return outputs;
    }

    if (step.type === 'pdf_merge') {
      const pdfs = inputs.filter((p) => path.extname(p).toLowerCase() === '.pdf');
      if (pdfs.length === 0) throw new Error('PDF Merge step requires at least one PDF input');
      if (pdfs.length === 1) {
        const copied = resolveOutputPath(pdfs[0], '_merged', 'pdf', { outputDir: stepOutDir, overwriteMode: 'rename' });
        fs.copyFileSync(pdfs[0], copied);
        return [copied];
      }
      const pdfEngine = registry.get('pdf-studio-engine');
      if (!pdfEngine) throw new Error('PDF engine not registered');
      const res = await pdfEngine.convert(toFileItem(pdfs[0]), 'merged-pdf', {
        inputPaths: pdfs,
        outputDir: stepOutDir,
        outputFileName: cfg.outputFileName ? String(cfg.outputFileName) : undefined,
        abortSignal
      });
      if (!res.success || !res.outputPath) throw new Error(res.error || 'PDF merge failed');
      return [res.outputPath];
    }

    if (step.type === 'pdf_compress') {
      const pdfEngine = registry.get('pdf-studio-engine');
      if (!pdfEngine) throw new Error('PDF engine not registered');
      const outputs: string[] = [];
      for (const p of inputs) {
        if (path.extname(p).toLowerCase() !== '.pdf') {
          outputs.push(p);
          continue;
        }
        const res = await pdfEngine.convert(toFileItem(p), 'compressed-pdf', {
          profile: cfg.level === 'high' ? 'high' : cfg.level === 'low' ? 'low' : 'balanced',
          outputDir: stepOutDir,
          abortSignal
        });
        if (!res.success || !res.outputPath) throw new Error(res.error || 'PDF compression failed');
        outputs.push(res.outputPath);
      }
      return outputs;
    }

    if (step.type === 'image_compress') {
      const imgEngine = registry.get('image-studio-engine');
      if (!imgEngine) throw new Error('Image engine not registered');
      const targetFmt = String(cfg.targetFormat || 'webp').toLowerCase();
      const outputs: string[] = [];
      for (const p of inputs) {
        const res = await imgEngine.convert(toFileItem(p), targetFmt, {
          quality: Number(cfg.quality || 82),
          stripMetadata: cfg.stripMetadata !== false,
          outputDir: stepOutDir,
          abortSignal
        });
        if (!res.success || !res.outputPath) throw new Error(res.error || 'Image compression failed');
        outputs.push(res.outputPath);
      }
      return outputs;
    }

    if (step.type === 'image_enhance') {
      const enhanceEngine = registry.get('image-enhance-engine');
      if (!enhanceEngine) throw new Error('Image Enhance engine not registered');
      const outputs: string[] = [];
      for (const p of inputs) {
        const ext = path.extname(p).replace('.', '').toLowerCase() || 'png';
        const res = await enhanceEngine.convert(toFileItem(p), ext, {
          ...cfg,
          autoEnhance: cfg.autoEnhance !== false,
          outputDir: stepOutDir,
          abortSignal
        });
        if (!res.success || !res.outputPath) throw new Error(res.error || 'Image enhancement failed');
        outputs.push(res.outputPath);
      }
      return outputs;
    }

    if (step.type === 'rename') {
      const template = String(cfg.template || '{name}_{date}_{n}');
      const outputs: string[] = [];
      for (let idx = 0; idx < inputs.length; idx++) {
        const src = inputs[idx];
        const newName = formatRenameFilename(template, src, idx);
        const dest = resolveOutputPath(src, '', path.extname(newName).replace('.', ''), {
          outputDir: stepOutDir,
          outputFileName: newName,
          overwriteMode: 'rename'
        });
        if (path.resolve(src) !== path.resolve(dest)) {
          fs.copyFileSync(src, dest);
        }
        outputs.push(dest);
      }
      return outputs;
    }

    if (step.type === 'organize') {
      const mode = cfg.mode === 'by_date' ? 'by_date' : 'by_type';
      const outputs: string[] = [];
      for (const src of inputs) {
        const sub = classifyOrganizeFolder(src, mode);
        const targetDir = path.join(stepOutDir, sub);
        fs.mkdirSync(targetDir, { recursive: true });
        const dest = resolveOutputPath(src, '', path.extname(src).replace('.', ''), {
          outputDir: targetDir,
          outputFileName: path.basename(src),
          overwriteMode: 'rename'
        });
        fs.copyFileSync(src, dest);
        outputs.push(dest);
      }
      return outputs;
    }

    if (step.type === 'encrypt') {
      const secEngine = registry.get('security-studio-engine');
      if (!secEngine) throw new Error('Security engine not registered');
      const password = String(cfg.password || '');
      if (password.length < 4) throw new Error('Encrypt workflow step requires a password of at least 4 characters');
      const outputs: string[] = [];
      for (const src of inputs) {
        const res = await secEngine.convert(toFileItem(src), 'encrypt', {
          password,
          outputDir: stepOutDir,
          abortSignal
        });
        if (!res.success || !res.outputPath) throw new Error(res.error || 'Encryption step failed');
        outputs.push(res.outputPath);
      }
      return outputs;
    }

    throw new Error(`Unsupported workflow step type: ${String(step.type)}`);
  }

  public markGeneratedOutput(filePath: string): void {
    const resolved = path.resolve(filePath);
    this.generatedOutputPaths.add(resolved);
    if (this.generatedOutputPaths.size > 2000) {
      const first = this.generatedOutputPaths.values().next().value;
      if (first) this.generatedOutputPaths.delete(first);
    }
    try {
      const stat = fs.statSync(resolved);
      this.processedSignatures.set(resolved, `${stat.size}:${Math.floor(stat.mtimeMs)}`);
    } catch {
      // File may have been moved by organize step
    }
  }

  public shouldIgnoreWatchedFile(workflow: WorkflowDefinition, filePath: string): boolean {
    const resolved = path.resolve(filePath);
    if (this.generatedOutputPaths.has(resolved)) return true;

    // Loop protection: never re-process files sitting inside the workflow's own outputFolder
    if (workflow.outputFolder) {
      const resolvedOut = path.resolve(workflow.outputFolder);
      if (resolved === resolvedOut || resolved.startsWith(resolvedOut + path.sep)) {
        return true;
      }
    }

    const base = path.basename(resolved);
    if (base.startsWith('.') || base.startsWith('~')) return true;

    const ext = path.extname(base).replace('.', '').toLowerCase();
    if (!ext || IGNORED_TEMP_EXTENSIONS.has(ext) || ext === 'ffenc') return true;

    if (workflow.watchExtensions && workflow.watchExtensions.length > 0) {
      const allowed = new Set(workflow.watchExtensions.map((e) => e.trim().replace(/^\./, '').toLowerCase()));
      if (!allowed.has(ext)) return true;
    }

    try {
      const stat = fs.statSync(resolved);
      if (!stat.isFile() || stat.size === 0) return true;
      const sig = `${stat.size}:${Math.floor(stat.mtimeMs)}`;
      if (this.processedSignatures.get(resolved) === sig) return true;
      return false;
    } catch {
      return true;
    }
  }

  public async setWatchersPaused(paused: boolean): Promise<{ paused: boolean; activeWatchCount: number }> {
    this.watchersPaused = paused;
    await this.syncWatchers();
    this.emitQueueChange();
    return { paused: this.watchersPaused, activeWatchCount: this.watchers.size };
  }

  public async syncWatchers(): Promise<void> {
    for (const watcher of this.watchers.values()) {
      try {
        watcher.close();
      } catch {
        // Ignore close error
      }
    }
    this.watchers.clear();

    if (this.watchersPaused) return;

    const workflows = await getAutomationWorkflows().catch(() => [] as WorkflowDefinition[]);
    for (const wf of workflows) {
      if (!wf.watchEnabled || !wf.watchFolder) continue;
      const watchDir = path.resolve(wf.watchFolder);
      if (!fs.existsSync(watchDir) || !fs.statSync(watchDir).isDirectory()) continue;

      // Infinite-loop safety: if watchFolder and outputFolder are identical, auto-force a nested subfolder fallback or warn
      if (wf.outputFolder && path.resolve(wf.outputFolder) === watchDir) {
        wf.outputFolder = path.join(watchDir, '_FileForge_Output');
      }

      try {
        const watcher = fs.watch(watchDir, { persistent: false }, (_eventType, filename) => {
          if (!filename || this.watchersPaused) return;
          const candidate = path.join(watchDir, filename.toString());
          if (this.shouldIgnoreWatchedFile(wf, candidate)) return;

          let batch = this.pendingWatchFiles.get(wf.id);
          if (!batch) {
            batch = new Set<string>();
            this.pendingWatchFiles.set(wf.id, batch);
          }
          batch.add(path.resolve(candidate));

          const prevTimer = this.watchDebounceTimers.get(wf.id);
          if (prevTimer) clearTimeout(prevTimer);

          const timer = setTimeout(() => {
            this.watchDebounceTimers.delete(wf.id);
            const collected = Array.from(this.pendingWatchFiles.get(wf.id) || []);
            this.pendingWatchFiles.delete(wf.id);

            const readyFiles: string[] = [];
            for (const f of collected) {
              if (!this.shouldIgnoreWatchedFile(wf, f)) {
                try {
                  const st = fs.statSync(f);
                  this.processedSignatures.set(f, `${st.size}:${Math.floor(st.mtimeMs)}`);
                  readyFiles.push(f);
                } catch {
                  // File disappeared before debounce settled
                }
              }
            }

            if (readyFiles.length > 0) {
              void this.enqueueWorkflow(wf, readyFiles, 'watcher');
            }
          }, 650);
          this.watchDebounceTimers.set(wf.id, timer);
        });
        this.watchers.set(wf.id, watcher);
      } catch {
        // Ignore inaccessible folder watcher error
      }
    }
  }

  public startScheduler(): void {
    if (this.schedulerTimer) return;
    this.schedulerTimer = setInterval(() => {
      void this.tickScheduler();
    }, 30000);
    if (typeof this.schedulerTimer.unref === 'function') {
      this.schedulerTimer.unref();
    }
  }

  public async tickScheduler(now = Date.now()): Promise<number> {
    if (this.watchersPaused) return 0;
    const workflows = await getAutomationWorkflows().catch(() => [] as WorkflowDefinition[]);
    let triggered = 0;

    for (const wf of workflows) {
      if (!wf.scheduleEnabled || !wf.watchFolder || !wf.scheduleIntervalMinutes || wf.scheduleIntervalMinutes <= 0) {
        continue;
      }
      const intervalMs = wf.scheduleIntervalMinutes * 60 * 1000;
      if (wf.lastRunAt && now - wf.lastRunAt < intervalMs) continue;

      const folder = path.resolve(wf.watchFolder);
      if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) continue;

      const entries = fs.readdirSync(folder).map((name) => path.join(folder, name));
      const matched = entries.filter((p) => !this.shouldIgnoreWatchedFile(wf, p));
      if (matched.length > 0) {
        for (const p of matched) {
          try {
            const st = fs.statSync(p);
            this.processedSignatures.set(path.resolve(p), `${st.size}:${Math.floor(st.mtimeMs)}`);
          } catch {}
        }
        wf.lastRunAt = now;
        await saveAutomationWorkflow(wf);
        await this.enqueueWorkflow(wf, matched, 'scheduled');
        triggered++;
      }
    }
    return triggered;
  }

  public shutdown(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    for (const timer of this.watchDebounceTimers.values()) {
      clearTimeout(timer);
    }
    this.watchDebounceTimers.clear();
    for (const watcher of this.watchers.values()) {
      try {
        watcher.close();
      } catch {}
    }
    this.watchers.clear();
    for (const ctrl of this.controllers.values()) {
      try {
        ctrl.abort();
      } catch {}
    }
    this.controllers.clear();
  }
}
