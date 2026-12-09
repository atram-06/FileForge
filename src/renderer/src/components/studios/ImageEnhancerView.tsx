import React, { useCallback, useEffect, useState } from 'react';
import { AIModelInfoDTO, EnhancePreviewResult, FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  Sparkles,
  UploadCloud,
  Undo2,
  Redo2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Upload,
  Trash2,
  Cpu,
  HardDrive,
  Columns,
  SplitSquareHorizontal,
  Save,
  Layers,
  CheckCircle2,
  Wand2
} from 'lucide-react';

export interface EnhanceSettings {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
  exposure: number;
  gamma: number;
  highlights: number;
  shadows: number;
  temperature: number;
  colorCorrection: boolean;
  autoEnhance: boolean;
  grayscale: boolean;
  noiseReduction: number;
  blurReduction: number;
  upscale: 1 | 2 | 4;
  lowResEnhance: boolean;
  faceRestore: boolean;
  oldPhotoRestore: boolean;
  jpegArtifactRemoval: boolean;
  aiDenoise: boolean;
  lowLightEnhance: boolean;
  backgroundMode: 'none' | 'remove' | 'transparent' | 'replace_color';
  backgroundColor: string;
  tileSize: number;
  outputFormat: 'png' | 'jpg' | 'webp' | 'tiff' | 'bmp';
  quality: number;
}

const DEFAULT_SETTINGS: EnhanceSettings = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  sharpness: 0,
  exposure: 0,
  gamma: 1.0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  colorCorrection: false,
  autoEnhance: false,
  grayscale: false,
  noiseReduction: 0,
  blurReduction: 0,
  upscale: 1,
  lowResEnhance: false,
  faceRestore: false,
  oldPhotoRestore: false,
  jpegArtifactRemoval: false,
  aiDenoise: false,
  lowLightEnhance: false,
  backgroundMode: 'none',
  backgroundColor: '#ffffff',
  tileSize: 1024,
  outputFormat: 'png',
  quality: 92
};

const ENHANCE_PRESETS: Array<{ name: string; patch: Partial<EnhanceSettings> }> = [
  { name: 'Natural Boost', patch: { autoEnhance: true, contrast: 10, saturation: 12, sharpness: 25 } },
  { name: 'Vivid Portrait', patch: { brightness: 6, contrast: 14, saturation: 18, temperature: 10, faceRestore: true } },
  { name: 'Crisp Scan', patch: { contrast: 32, sharpness: 65, grayscale: true, blurReduction: 30 } },
  { name: 'Low-Light Rescue', patch: { lowLightEnhance: true, shadows: 35, noiseReduction: 25 } },
  { name: 'Vintage Restore', patch: { oldPhotoRestore: true, jpegArtifactRemoval: true, colorCorrection: true } },
  { name: 'B&W Dramatic', patch: { grayscale: true, contrast: 35, shadows: -15, highlights: 15, sharpness: 30 } }
];

interface ImageEnhancerViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onBatchEnhance: (imageFiles: FileItem[], options: Record<string, unknown>) => Promise<string | null>;
  onCancelJob?: (jobId: string) => Promise<void>;
  activeJobProgress?: { jobId: string; progress: number; status: string; error?: string; outputPath?: string } | null;
  onNotify?: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const ImageEnhancerView: React.FC<ImageEnhancerViewProps> = ({
  files,
  onSelectFiles,
  onBatchEnhance,
  onCancelJob,
  activeJobProgress,
  onNotify
}) => {
  const imageFiles = files.filter((f) =>
    ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif'].includes(f.extension.toLowerCase())
  );
  const selectedImage = imageFiles[0];

  const [settings, setSettings] = useState<EnhanceSettings>(DEFAULT_SETTINGS);
  const [undoStack, setUndoStack] = useState<EnhanceSettings[]>([]);
  const [redoStack, setRedoStack] = useState<EnhanceSettings[]>([]);

  const [preview, setPreview] = useState<EnhancePreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [compareMode, setCompareMode] = useState<'slider' | 'side-by-side'>('slider');
  const [sliderPos, setSliderPos] = useState(50);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [rightTab, setRightTab] = useState<'basic' | 'ai' | 'models'>('basic');
  const [runningJobId, setRunningJobId] = useState<string | null>(null);

  // AI Model Manager state
  const [models, setModels] = useState<AIModelInfoDTO[]>([]);
  const [modelsStorageBytes, setModelsStorageBytes] = useState(0);
  const [hardware, setHardware] = useState<{ opencvVersion?: string; cpuCores?: number; openclAvailable?: boolean; cudaAvailable?: boolean } | null>(null);
  const [modelBusyId, setModelBusyId] = useState<string | null>(null);

  const commitSettings = (updater: EnhanceSettings | ((prev: EnhanceSettings) => EnhanceSettings)) => {
    setSettings((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      setUndoStack((u) => [...u.slice(-24), prev]);
      setRedoStack([]);
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, settings]);
    setSettings(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, settings]);
    setSettings(next);
  };

  const handleReset = () => {
    commitSettings(DEFAULT_SETTINGS);
  };

  const refreshModelsAndHw = useCallback(async () => {
    if (!window.fileForge) return;
    try {
      const [mRes, hwRes] = await Promise.all([
        window.fileForge.getAIModels(),
        window.fileForge.getEnhanceHardware()
      ]);
      setModels(mRes.models || []);
      setModelsStorageBytes(mRes.totalStorageBytes || 0);
      if (hwRes.success) setHardware(hwRes);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    refreshModelsAndHw();
  }, [refreshModelsAndHw]);

  useEffect(() => {
    if (!selectedImage || !window.fileForge?.enhancePreview) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await window.fileForge.enhancePreview(selectedImage.path, settings as unknown as Record<string, unknown>);
        if (!cancelled) {
          setPreview(res);
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedImage?.path, settings]);

  const handleSaveAs = async () => {
    if (!selectedImage || !window.fileForge?.enhanceSaveAs) return;
    onNotify?.('Rendering full-resolution enhanced image locally...', 'info');
    const res = await window.fileForge.enhanceSaveAs(selectedImage.path, settings as unknown as Record<string, unknown>);
    if (res.success && res.outputPath) {
      onNotify?.(`Enhanced image saved: ${res.outputPath}`, 'success');
    } else if (res.error && res.error !== 'Save cancelled') {
      onNotify?.(res.error, 'error');
    }
  };

  const handleBatch = async () => {
    if (imageFiles.length === 0) return;
    const jid = await onBatchEnhance(imageFiles, settings as unknown as Record<string, unknown>);
    if (jid) setRunningJobId(jid);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span>100% Local Image Enhancement Studio</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">AI Image Enhancer</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Offline tone, sharpness, denoising, super-resolution (2x/4x), restoration, and background removal — zero cloud APIs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 disabled:opacity-40 cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 disabled:opacity-40 cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center space-x-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={!selectedImage}
            onClick={() => commitSettings((s) => ({ ...s, autoEnhance: !s.autoEnhance }))}
            className={`flex items-center space-x-1 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
              settings.autoEnhance
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-purple-50 text-purple-700 border-purple-200'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Auto Enhance</span>
          </button>
          <button
            type="button"
            disabled={!selectedImage}
            onClick={handleSaveAs}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save As</span>
          </button>
          {imageFiles.length > 1 && (
            <button
              type="button"
              onClick={handleBatch}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Batch ({imageFiles.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {activeJobProgress && runningJobId === activeJobProgress.jobId && (
        <div className="p-3 rounded-2xl bg-white border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800">{activeJobProgress.status}</span>
            <div className="flex items-center space-x-2">
              <span className="font-mono font-bold text-indigo-600">{activeJobProgress.progress}%</span>
              {activeJobProgress.progress > 0 && activeJobProgress.progress < 100 && onCancelJob && (
                <button
                  type="button"
                  onClick={() => onCancelJob(runningJobId)}
                  className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-600 transition-all" style={{ width: `${activeJobProgress.progress}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workspace Canvas (2 Cols) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setCompareMode('slider')}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  compareMode === 'slider' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'
                }`}
              >
                <SplitSquareHorizontal className="w-3.5 h-3.5" />
                <span>Before/After Slider</span>
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('side-by-side')}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  compareMode === 'side-by-side' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Side-by-Side</span>
              </button>
            </div>

            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => (z === 'fit' ? 75 : Math.max(25, z - 25)))}
                className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] font-bold w-12 text-center">
                {zoom === 'fit' ? 'Fit' : `${zoom}%`}
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => (z === 'fit' ? 125 : Math.min(200, z + 25)))}
                className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom('fit')}
                className="flex items-center space-x-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 font-semibold cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Fit</span>
              </button>
            </div>
          </div>

          {/* Image Preview Viewport */}
          {!selectedImage ? (
            <div
              onClick={onSelectFiles}
              className="rounded-3xl border-2 border-dashed border-slate-300 hover:border-purple-400 bg-white p-14 text-center cursor-pointer"
            >
              <UploadCloud className="w-10 h-10 text-purple-500 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">Open Image(s) to Enhance</h3>
              <p className="text-xs text-slate-400 mt-1">
                Supports PNG, JPG, WEBP, BMP, and TIFF. Basic & OpenCV enhancements work with zero downloads.
              </p>
              <button type="button" className="mt-4 px-5 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer">
                + Select Image
              </button>
            </div>
          ) : (
            <div className="bg-slate-900 rounded-3xl p-4 min-h-[380px] flex flex-col justify-between overflow-hidden relative">
              {previewLoading && (
                <span className="absolute top-3 right-3 z-20 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                  Updating preview...
                </span>
              )}

              {preview?.originalDataUrl && preview?.enhancedDataUrl ? (
                compareMode === 'side-by-side' ? (
                  <div className="grid grid-cols-2 gap-3 overflow-auto max-h-[460px]">
                    <div className="text-center space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Original</span>
                      <img
                        src={preview.originalDataUrl}
                        alt="Original"
                        className="mx-auto rounded-xl border border-slate-700"
                        style={zoom === 'fit' ? { maxHeight: '400px', objectFit: 'contain' } : { width: `${zoom}%` }}
                      />
                    </div>
                    <div className="text-center space-y-1">
                      <span className="text-[10px] uppercase font-bold text-emerald-400">Enhanced</span>
                      <img
                        src={preview.enhancedDataUrl}
                        alt="Enhanced"
                        className="mx-auto rounded-xl border border-slate-700"
                        style={zoom === 'fit' ? { maxHeight: '400px', objectFit: 'contain' } : { width: `${zoom}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative mx-auto overflow-hidden rounded-2xl border border-slate-700 select-none flex justify-center bg-slate-950 max-h-[420px]">
                      <div
                        className="relative inline-block"
                        style={zoom === 'fit' ? { maxHeight: '400px' } : { width: `${zoom}%` }}
                      >
                        <img
                          src={preview.enhancedDataUrl}
                          alt="Enhanced"
                          className="block max-h-[400px] w-auto object-contain"
                        />
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                        >
                          <img
                            src={preview.originalDataUrl}
                            alt="Original"
                            className="block max-h-[400px] w-auto object-contain"
                          />
                        </div>
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                          style={{ left: `${sliderPos}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 px-2 text-[11px] text-slate-300">
                      <span>Before</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={sliderPos}
                        onChange={(e) => setSliderPos(Number(e.target.value))}
                        className="flex-1"
                      />
                      <span>After ({sliderPos}%)</span>
                    </div>
                  </div>
                )
              ) : (
                <div className="py-20 text-center text-xs text-slate-400">
                  {preview?.error || 'Generating local preview...'}
                </div>
              )}

              {/* Resolution & Size Info Bar */}
              {preview && preview.success && (
                <div className="mt-3 pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between text-[11px] text-slate-300 gap-2">
                  <span>
                    Resolution: <strong>{preview.originalWidth}x{preview.originalHeight}</strong> &rarr;{' '}
                    <strong className="text-emerald-400">{preview.enhancedWidth}x{preview.enhancedHeight}</strong>
                  </span>
                  <span>
                    Estimated Output: <strong>{formatFileSize(preview.estimatedBytes || 0)}</strong>
                  </span>
                  <span className="text-indigo-300 font-mono">{preview.usedEngine}</span>
                </div>
              )}
            </div>
          )}

          {/* Presets Row */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <p className="text-xs font-bold text-slate-800">Enhancement Presets</p>
            <div className="flex flex-wrap gap-2">
              {ENHANCE_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => commitSettings({ ...DEFAULT_SETTINGS, ...p.patch, outputFormat: settings.outputFormat, quality: settings.quality })}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls Column */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 h-fit">
          <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-xs">
            {[
              { id: 'basic' as const, label: 'Adjustments' },
              { id: 'ai' as const, label: 'AI & BG' },
              { id: 'models' as const, label: 'Models' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRightTab(t.id)}
                className={`py-1.5 rounded-lg font-bold cursor-pointer ${
                  rightTab === t.id ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {rightTab === 'basic' && (
            <div className="space-y-3 text-xs max-h-[520px] overflow-y-auto pr-1">
              {[
                { key: 'brightness' as const, label: 'Brightness', min: -100, max: 100, step: 1 },
                { key: 'contrast' as const, label: 'Contrast', min: -100, max: 100, step: 1 },
                { key: 'saturation' as const, label: 'Saturation', min: -100, max: 100, step: 1 },
                { key: 'sharpness' as const, label: 'Sharpness', min: 0, max: 200, step: 2 },
                { key: 'exposure' as const, label: 'Exposure (EV)', min: -2, max: 2, step: 0.1 },
                { key: 'gamma' as const, label: 'Gamma', min: 0.2, max: 3.0, step: 0.05 },
                { key: 'highlights' as const, label: 'Highlights', min: -100, max: 100, step: 1 },
                { key: 'shadows' as const, label: 'Shadows', min: -100, max: 100, step: 1 },
                { key: 'temperature' as const, label: 'Temperature', min: -100, max: 100, step: 1 },
                { key: 'noiseReduction' as const, label: 'Noise Reduction', min: 0, max: 100, step: 2 },
                { key: 'blurReduction' as const, label: 'Blur Reduction', min: 0, max: 100, step: 2 }
              ].map((ctrl) => (
                <div key={ctrl.key}>
                  <div className="flex justify-between font-semibold text-slate-700">
                    <span>{ctrl.label}</span>
                    <span className="font-mono text-indigo-600">{settings[ctrl.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={settings[ctrl.key]}
                    onChange={(e) => commitSettings((s) => ({ ...s, [ctrl.key]: Number(e.target.value) }))}
                    className="w-full"
                  />
                </div>
              ))}

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.colorCorrection}
                    onChange={(e) => commitSettings((s) => ({ ...s, colorCorrection: e.target.checked }))}
                  />
                  <span>Auto Color Correction (White Balance)</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.grayscale}
                    onChange={(e) => commitSettings((s) => ({ ...s, grayscale: e.target.checked }))}
                  />
                  <span>Grayscale</span>
                </label>
              </div>
            </div>
          )}

          {rightTab === 'ai' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Super-Resolution Upscaling</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 4] as const).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => commitSettings((s) => ({ ...s, upscale: scale }))}
                      className={`py-2 rounded-xl border font-bold cursor-pointer ${
                        settings.upscale === scale
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {scale === 1 ? '1x (Off)' : `${scale}x Upscale`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { key: 'lowResEnhance' as const, label: 'Low-Resolution Detail Enhancement' },
                  { key: 'faceRestore' as const, label: 'Face Restoration' },
                  { key: 'oldPhotoRestore' as const, label: 'Old Photo Restoration' },
                  { key: 'jpegArtifactRemoval' as const, label: 'JPEG Artifact Removal' },
                  { key: 'aiDenoise' as const, label: 'AI / Deep Denoising' },
                  { key: 'lowLightEnhance' as const, label: 'Low-Light Enhancement' }
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings[opt.key]}
                      onChange={(e) => commitSettings((s) => ({ ...s, [opt.key]: e.target.checked }))}
                    />
                    <span className="font-medium text-slate-700">{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="font-bold text-slate-700 block">Background Tool</label>
                <select
                  value={settings.backgroundMode}
                  onChange={(e) => commitSettings((s) => ({ ...s, backgroundMode: e.target.value as EnhanceSettings['backgroundMode'] }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="none">Keep Original Background</option>
                  <option value="transparent">Remove Background (Transparent PNG)</option>
                  <option value="replace_color">Replace Background with Color</option>
                </select>
                {settings.backgroundMode === 'replace_color' && (
                  <div className="flex items-center space-x-2">
                    <span className="text-slate-500">Color:</span>
                    <input
                      type="color"
                      value={settings.backgroundColor}
                      onChange={(e) => commitSettings((s) => ({ ...s, backgroundColor: e.target.value }))}
                    />
                    <span className="font-mono">{settings.backgroundColor}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Output Format</label>
                    <select
                      value={settings.outputFormat}
                      onChange={(e) => commitSettings((s) => ({ ...s, outputFormat: e.target.value as EnhanceSettings['outputFormat'] }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold uppercase"
                    >
                      <option value="png">PNG</option>
                      <option value="jpg">JPG</option>
                      <option value="webp">WEBP</option>
                      <option value="tiff">TIFF</option>
                      <option value="bmp">BMP</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Quality ({settings.quality}%)</label>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={settings.quality}
                      onChange={(e) => commitSettings((s) => ({ ...s, quality: Number(e.target.value) }))}
                      className="w-full mt-2"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {rightTab === 'models' && (
            <div className="space-y-3 text-xs max-h-[520px] overflow-y-auto pr-1">
              {hardware && (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center space-x-1.5 font-bold text-slate-800">
                    <Cpu className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Hardware & Storage</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    CPU: {hardware.cpuCores} cores • CUDA GPU: {hardware.cudaAvailable ? 'Available' : 'No (CPU Fallback)'} • OpenCL:{' '}
                    {hardware.openclAvailable ? 'Yes' : 'No'}
                  </p>
                  <p className="text-[11px] text-slate-600 flex items-center space-x-1">
                    <HardDrive className="w-3 h-3" />
                    <span>Model Storage Used: {formatFileSize(modelsStorageBytes)}</span>
                  </p>
                </div>
              )}

              {models.map((m) => (
                <div key={m.id} className="p-3 rounded-2xl border border-slate-200 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-800">{m.name}</p>
                      <p className="text-[10px] text-slate-400">
                        {m.task} • ~{m.sizeMB} MB • {m.license}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        m.installed ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {m.installed ? 'Installed' : 'Not Installed'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{m.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {m.installed ? (
                      <>
                        {m.sha256Verified && (
                          <span className="inline-flex items-center space-x-1 text-[10px] text-emerald-600 font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Verified</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await window.fileForge?.deleteAIModel(m.id);
                            await refreshModelsAndHw();
                            onNotify?.(`Removed model ${m.name}`, 'info');
                          }}
                          className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={modelBusyId === m.id}
                          onClick={async () => {
                            const res = await window.fileForge?.importAIModel(m.id);
                            if (res?.success) {
                              await refreshModelsAndHw();
                              onNotify?.(`Imported ${m.name} locally.`, 'success');
                            } else if (res?.error && res.error !== 'Import cancelled') {
                              onNotify?.(res.error, 'error');
                            }
                          }}
                          className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Import .onnx</span>
                        </button>
                        {m.downloadUrl?.endsWith('.onnx') && (
                          <button
                            type="button"
                            disabled={modelBusyId === m.id}
                            onClick={async () => {
                              setModelBusyId(m.id);
                              const res = await window.fileForge?.downloadAIModel(m.id);
                              setModelBusyId(null);
                              if (res?.success) {
                                await refreshModelsAndHw();
                                onNotify?.(`Downloaded ${m.name} for offline use.`, 'success');
                              } else {
                                onNotify?.(res?.error || 'Download failed', 'error');
                              }
                            }}
                            className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>{modelBusyId === m.id ? 'Downloading...' : 'Download'}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
