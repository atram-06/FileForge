import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import {
  resetDatabaseInstance,
  initializeDatabase,
  getAutomationWorkflows,
  saveAutomationWorkflow,
  deleteAutomationWorkflow,
  getHistoryRecords
} from '../../src/main/db';
import { AutomationManager } from '../../src/main/automation/manager';
import { EngineRegistry } from '../../engines/registry';
import { ImageEngine } from '../../engines/images';
import { PdfEngine } from '../../engines/pdf';
import { WorkflowDefinition } from '../../src/shared/types';

const tempRoots: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempRoots.push(dir);
  return dir;
}

describe('v0.5.0 Automation & Productivity Studio', () => {
  beforeEach(async () => {
    const userDataDir = makeTempDir('ff-v050-userdata-');
    process.env.FILEFORGE_USER_DATA_DIR = userDataDir;
    process.env.FILEFORGE_TEMP_DIR = makeTempDir('ff-v050-tmp-');
    resetDatabaseInstance();
    await initializeDatabase();

    const registry = EngineRegistry.getInstance();
    if (!registry.get('image-studio-engine')) registry.register(new ImageEngine());
    if (!registry.get('pdf-studio-engine')) registry.register(new PdfEngine());
  });

  afterAll(() => {
    AutomationManager.getInstance().shutdown();
    resetDatabaseInstance();
    for (const dir of tempRoots) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {}
    }
  });

  it('persists workflow presets and supports custom workflow CRUD in SQLite', async () => {
    const presets = await getAutomationWorkflows();
    expect(presets.length).toBeGreaterThanOrEqual(3);
    expect(presets.some((w) => w.id === 'wf-preset-images-pdf-compress')).toBe(true);

    const custom: WorkflowDefinition = {
      id: 'wf-custom-test-1',
      name: 'Study Pack Builder',
      description: 'Test reusable pipeline',
      watchEnabled: false,
      watchExtensions: ['png'],
      scheduleEnabled: false,
      scheduleIntervalMinutes: 15,
      notifyOnComplete: false,
      steps: [
        { id: 's1', type: 'convert', label: 'Convert to PDF', enabled: true, config: { targetFormat: 'pdf', mergePdf: true } }
      ],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await saveAutomationWorkflow(custom);
    const listAfterSave = await getAutomationWorkflows();
    expect(listAfterSave.some((w) => w.id === 'wf-custom-test-1' && w.name === 'Study Pack Builder')).toBe(true);

    const deleted = await deleteAutomationWorkflow('wf-custom-test-1');
    expect(deleted).toBe(true);
    const listAfterDelete = await getAutomationWorkflows();
    expect(listAfterDelete.some((w) => w.id === 'wf-custom-test-1')).toBe(false);
  });

  it('executes a multi-step pipeline (Images -> PDF -> Compress -> Rename) and records SQLite history', async () => {
    const workDir = makeTempDir('ff-v050-work-');
    const outDir = path.join(workDir, 'outputs');
    const img1 = path.join(workDir, 'slide1.png');
    const img2 = path.join(workDir, 'slide2.png');

    spawnSync('python', [
      '-c',
      `from PIL import Image
Image.new('RGB', (160, 120), (30, 90, 200)).save(r'${img1}')
Image.new('RGB', (160, 120), (200, 90, 30)).save(r'${img2}')`
    ]);

    const wf: WorkflowDefinition = {
      id: 'wf-e2e-images-pdf',
      name: 'Images to Compressed Renamed PDF',
      description: 'Real multi-step execution test',
      watchEnabled: false,
      scheduleEnabled: false,
      scheduleIntervalMinutes: 30,
      notifyOnComplete: false,
      outputFolder: outDir,
      steps: [
        { id: 'st1', type: 'convert', label: 'Images to PDF', enabled: true, config: { targetFormat: 'pdf', mergePdf: true } },
        { id: 'st2', type: 'pdf_compress', label: 'Compress PDF', enabled: true, config: { level: 'medium' } },
        { id: 'st3', type: 'rename', label: 'Rename Output', enabled: true, config: { template: 'merged_notes_{date}_{n}' } }
      ],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await saveAutomationWorkflow(wf);

    const manager = AutomationManager.getInstance();
    const task = await manager.enqueueWorkflow(wf, [img1, img2], 'manual');

    // Wait for async queue execution to settle
    for (let i = 0; i < 80; i++) {
      const snap = manager.getQueueSnapshot();
      const found = snap.tasks.find((t) => t.id === task.id);
      if (found && (found.status === 'completed' || found.status === 'failed')) {
        expect(found.error).toBeUndefined();
        expect(found.status).toBe('completed');
        expect(found.outputPaths.length).toBe(1);
        expect(fs.existsSync(found.outputPaths[0])).toBe(true);
        expect(path.basename(found.outputPaths[0])).toContain('merged_notes_');
        expect(found.outputPaths[0].endsWith('.pdf')).toBe(true);
        const header = fs.readFileSync(found.outputPaths[0]).subarray(0, 4).toString();
        expect(header).toBe('%PDF');

        const hist = await getHistoryRecords();
        expect(hist.some((h) => h.id === task.id && h.status === 'success' && h.engineId === 'automation')).toBe(true);
        return;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('Timed out waiting for AutomationManager pipeline completion');
  }, 30000);

  it('prevents infinite watcher loops, ignores temp/disallowed files, and respects scheduler intervals', async () => {
    const watchDir = makeTempDir('ff-v050-watch-');
    const outDir = path.join(watchDir, '_FileForge_Output');
    fs.mkdirSync(outDir, { recursive: true });

    const generatedFile = path.join(watchDir, 'produced.pdf');
    fs.writeFileSync(generatedFile, '%PDF-1.4\ntest');

    const nestedOutFile = path.join(outDir, 'photo.png');
    fs.writeFileSync(nestedOutFile, 'pngdata');

    const tempFile = path.join(watchDir, 'download.tmp');
    fs.writeFileSync(tempFile, 'temp');

    const disallowedFile = path.join(watchDir, 'readme.txt');
    fs.writeFileSync(disallowedFile, 'hello');

    const validImage = path.join(watchDir, 'photo_input.png');
    spawnSync('python', [
      '-c',
      `from PIL import Image; Image.new('RGB', (40, 40), (10, 200, 10)).save(r'${validImage}')`
    ]);

    const wf: WorkflowDefinition = {
      id: 'wf-loop-guard',
      name: 'Loop Guarded Scheduled Task',
      description: 'Validates infinite loop guard and interval execution',
      watchEnabled: false,
      watchFolder: watchDir,
      watchExtensions: ['png'],
      outputFolder: outDir,
      scheduleEnabled: true,
      scheduleIntervalMinutes: 10,
      notifyOnComplete: false,
      steps: [
        { id: 's1', type: 'image_compress', label: 'Compress PNG to WebP', enabled: true, config: { targetFormat: 'webp', quality: 80 } }
      ],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await saveAutomationWorkflow(wf);

    const manager = AutomationManager.getInstance();
    manager.markGeneratedOutput(generatedFile);

    expect(manager.shouldIgnoreWatchedFile(wf, generatedFile)).toBe(true);
    expect(manager.shouldIgnoreWatchedFile(wf, nestedOutFile)).toBe(true);
    expect(manager.shouldIgnoreWatchedFile(wf, tempFile)).toBe(true);
    expect(manager.shouldIgnoreWatchedFile(wf, disallowedFile)).toBe(true);
    expect(manager.shouldIgnoreWatchedFile(wf, validImage)).toBe(false);

    const firstTrigger = await manager.tickScheduler(Date.now());
    expect(firstTrigger).toBe(1);

    // Immediately ticking again inside interval must not double-trigger
    const secondTrigger = await manager.tickScheduler(Date.now() + 1000);
    expect(secondTrigger).toBe(0);
  }, 20000);
});
