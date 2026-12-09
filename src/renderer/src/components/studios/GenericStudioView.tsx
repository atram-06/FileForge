import React, { useEffect, useState } from 'react';
import { ArchiveEntryInfo, FileItem, ModuleId } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  Settings2,
  Trash2,
  Eye,
  UploadCloud,
  ArrowLeft,
  FolderOpen,
  ExternalLink,
  Info
} from 'lucide-react';

interface StudioMeta {
  title: string;
  tagline: string;
  category: string;
  description: string;
  supportedOutputs: string[];
  badges: string[];
  fidelityNote?: string;
}

const STUDIO_METAS: Record<string, StudioMeta> = {
  documents: {
    title: 'Document Studio',
    tagline: 'High-Fidelity Offline Document Transformation',
    category: 'DOCUMENT PROCESSING',
    description: 'Convert between PDF, DOCX, TXT, Markdown, HTML, XLSX, CSV, and PPTX 100% offline.',
    supportedOutputs: ['DOCX (Word Document)', 'PDF (Portable Document)', 'TXT (Plain Text)', 'XLSX (Spreadsheet)', 'CSV (Comma Separated)'],
    badges: ['PDF', 'DOCX', 'XLSX', 'PPTX', 'HTML', 'MD'],
    fidelityNote: 'Offline conversion preserves headings, paragraphs, tables, and lists. Complex floating shapes or Office macros in PDF/PPTX/DOCX may be simplified without LibreOffice.'
  },
  images: {
    title: 'Image Studio',
    tagline: 'Image Conversion, Resize, Crop & EXIF Stripping',
    category: 'IMAGE OPTIMIZATION',
    description: 'Convert JPG, PNG, WEBP, BMP, TIFF, GIF, ICO, SVG, resize, crop, rotate/flip, strip EXIF, or compile to PDF.',
    supportedOutputs: ['PNG (Lossless)', 'JPG (Compressed)', 'WEBP (Web Ready)', 'BMP', 'TIFF', 'GIF', 'ICO', 'PDF (Compile Images)'],
    badges: ['PNG', 'JPG', 'WEBP', 'SVG', 'TIFF']
  },
  videos: {
    title: 'Video Studio',
    tagline: 'Offline FFmpeg Video Transcoder & Compressor',
    category: 'VIDEO ENCODING',
    description: 'Convert MP4, MKV, AVI, WEBM, MOV, compress, trim, scale resolution, extract audio/thumbnails, or make GIFs.',
    supportedOutputs: ['MP4 (H.264)', 'MKV (Matroska)', 'WEBM (VP8/Vorbis)', 'AVI', 'GIF (Animated)', 'MP3 (Extract Audio)', 'WAV (Extract Audio)', 'THUMBNAIL (Frame JPG)'],
    badges: ['MP4', 'MKV', 'WEBM', 'GIF']
  },
  audio: {
    title: 'Audio Studio',
    tagline: 'High-Quality FFmpeg Audio Processing',
    category: 'AUDIO TRANSCODE',
    description: 'Transcode MP3, WAV, FLAC, AAC, OGG, M4A, adjust bitrates, trim audio, and normalize volume.',
    supportedOutputs: ['MP3 (Standard)', 'WAV (Uncompressed)', 'FLAC (Lossless)', 'AAC', 'OGG'],
    badges: ['MP3', 'WAV', 'FLAC', 'AAC']
  },
  archives: {
    title: 'Archive Studio',
    tagline: 'Safe Archive Creation, Preview & Extraction',
    category: 'ARCHIVE MANAGEMENT',
    description: 'Create and extract ZIP, TAR, GZ, and TAR.GZ archives with preview, selective extraction, and bomb/traversal protection.',
    supportedOutputs: ['ZIP (Archive)', 'TAR (Tarball)', 'GZ (Gzip)', 'TAR.GZ (Gzipped Tarball)', 'EXTRACT (Safe Unpack)'],
    badges: ['ZIP', 'TAR', 'GZ', 'TAR.GZ']
  },
  'student-studio': {
    title: 'Student Studio',
    tagline: 'Academic Submission Optimizer',
    category: 'ACADEMIC TOOLKIT',
    description: 'Optimize lecture PDFs for ink-saving 2-Up / 4-Up printing or compress assignments cleanly.',
    supportedOutputs: ['PRINT-OPTIMIZE (2-Up / 4-Up PDF)', 'COMPRESS (Reduced PDF)', 'PDF (Images to Study PDF)'],
    badges: ['2-Up Print', '4-Up Print', 'Compress']
  },
  security: {
    title: 'Security & Privacy Studio',
    tagline: 'Scheduled for v0.4.0',
    category: 'SECURITY VAULT (ROADMAP v0.4.0)',
    description: 'AES-256 encryption, permanent redaction, and duplicate finder are scheduled in v0.4.0. EXIF stripping and PDF password protection are available now in Image Studio and PDF Studio.',
    supportedOutputs: ['Available in v0.4.0'],
    badges: ['v0.4.0']
  },
  automation: {
    title: 'Automation & Watcher',
    tagline: 'Scheduled for v0.5.0',
    category: 'AUTOMATION PIPELINE (ROADMAP v0.5.0)',
    description: 'Visual workflow builder, scheduled tasks, and scoped folder monitoring are scheduled in v0.5.0.',
    supportedOutputs: ['Available in v0.5.0'],
    badges: ['v0.5.0']
  },
  'ai-studio': {
    title: 'Offline AI Studio',
    tagline: 'Scheduled for v0.6.0',
    category: 'OFFLINE AI (ROADMAP v0.6.0)',
    description: 'Local document Q&A, summarization, and Whisper transcription are scheduled in v0.6.0.',
    supportedOutputs: ['Available in v0.6.0'],
    badges: ['v0.6.0']
  }
};

interface GenericStudioViewProps {
  moduleId: ModuleId;
  files: FileItem[];
  onBack: () => void;
  onSelectFiles: () => void;
  onRemoveFile: (id: string) => void;
  onStartConversion: (targetFormat?: string, options?: Record<string, unknown>) => Promise<string | null>;
  onCancelJob?: (jobId: string) => Promise<void>;
  activeJobProgress?: { jobId: string; progress: number; status: string; error?: string; outputPath?: string } | null;
}

export const GenericStudioView: React.FC<GenericStudioViewProps> = ({
  moduleId,
  files,
  onBack,
  onSelectFiles,
  onRemoveFile,
  onStartConversion,
  onCancelJob,
  activeJobProgress
}) => {
  const meta = STUDIO_METAS[moduleId] || {
    title: 'Studio',
    tagline: 'Offline Processing Tool',
    category: 'PROCESSING',
    description: 'Select your files to begin offline conversion.',
    supportedOutputs: ['DOCX', 'PDF', 'TXT'],
    badges: ['PDF', 'DOCX']
  };

  const [outputFormat, setOutputFormat] = useState(meta.supportedOutputs[0]);
  const [outputDir, setOutputDir] = useState('');
  const [runningJobId, setRunningJobId] = useState<string | null>(null);

  // Image options
  const [imgQuality, setImgQuality] = useState(90);
  const [imgWidth, setImgWidth] = useState('');
  const [imgHeight, setImgHeight] = useState('');
  const [maintainAspect, setMaintainAspect] = useState(true);
  const [imgRotate, setImgRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [stripMetadata, setStripMetadata] = useState(false);
  const [combineImagesToPdf, setCombineImagesToPdf] = useState(true);

  // Media options
  const [crf, setCrf] = useState(24);
  const [resolution, setResolution] = useState('');
  const [audioBitrate, setAudioBitrate] = useState('192k');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [normalizeAudio, setNormalizeAudio] = useState(false);

  // Archive options & preview
  const [compressionLevel, setCompressionLevel] = useState(6);
  const [archiveEntries, setArchiveEntries] = useState<ArchiveEntryInfo[]>([]);
  const [selectedEntries, setSelectedEntries] = useState<Set<string>>(new Set());

  // Student print options
  const [studentNup, setStudentNup] = useState(2);
  const [studentGray, setStudentGray] = useState(true);

  useEffect(() => {
    setOutputFormat(meta.supportedOutputs[0]);
  }, [moduleId]);

  const selectedFile = files[0];

  useEffect(() => {
    let active = true;
    async function loadArchivePreview() {
      if (moduleId !== 'archives' || !selectedFile || !window.fileForge?.listArchive) {
        if (active) setArchiveEntries([]);
        return;
      }
      const ext = selectedFile.extension.toLowerCase();
      if (!['zip', 'tar', 'gz', 'tgz'].includes(ext)) {
        if (active) setArchiveEntries([]);
        return;
      }
      const res = await window.fileForge.listArchive(selectedFile.path);
      if (active && res.success && res.entries) {
        setArchiveEntries(res.entries);
        setSelectedEntries(new Set(res.entries.map((e) => e.name)));
      }
    }
    loadArchivePreview();
    return () => {
      active = false;
    };
  }, [moduleId, selectedFile?.path]);

  const isRoadmapModule = ['security', 'automation', 'ai-studio'].includes(moduleId);

  const handleExecute = async () => {
    if (isRoadmapModule || files.length === 0) return;
    const cleanFmt = outputFormat.split(' ')[0].toLowerCase();
    const opts: Record<string, unknown> = {
      outputDir: outputDir || undefined
    };

    if (moduleId === 'images') {
      opts.quality = imgQuality;
      if (imgWidth) opts.width = Number(imgWidth);
      if (imgHeight) opts.height = Number(imgHeight);
      opts.maintainAspectRatio = maintainAspect;
      if (imgRotate) opts.rotateDegrees = imgRotate;
      opts.flipHorizontal = flipH;
      opts.flipVertical = flipV;
      opts.stripMetadata = stripMetadata;
      if (cleanFmt === 'pdf' && combineImagesToPdf && files.length > 1) {
        opts.inputPaths = files.map((f) => f.path);
      }
    } else if (moduleId === 'videos' || moduleId === 'audio') {
      opts.crf = crf;
      if (resolution) opts.resolution = resolution;
      opts.audioBitrate = audioBitrate;
      if (startTime.trim()) opts.startTime = startTime.trim();
      if (endTime.trim()) opts.endTime = endTime.trim();
      opts.normalize = normalizeAudio;
      if (moduleId === 'videos' && cleanFmt === 'mp4') opts.compress = crf !== 23;
    } else if (moduleId === 'archives') {
      opts.compressionLevel = compressionLevel;
      if (cleanFmt === 'extract') {
        if (archiveEntries.length > 0 && selectedEntries.size < archiveEntries.length) {
          opts.selectedEntries = Array.from(selectedEntries);
        }
      } else if (files.length > 1) {
        opts.inputPaths = files.map((f) => f.path);
      }
    } else if (moduleId === 'student-studio') {
      opts.nup = studentNup;
      opts.grayscale = studentGray;
    }

    const jobId = await onStartConversion(cleanFmt, opts);
    if (jobId) setRunningJobId(jobId);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center space-x-2 mb-1.5">
            <button
              type="button"
              onClick={onBack}
              className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">
              {meta.category}
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{meta.title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{meta.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {meta.badges.map((b) => (
            <span key={b} className="px-2.5 py-1 rounded-xl text-xs font-bold border bg-indigo-50 text-indigo-700 border-indigo-100">
              {b}
            </span>
          ))}
        </div>
      </div>

      {meta.fidelityNote && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start space-x-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{meta.fidelityNote}</span>
        </div>
      )}

      {activeJobProgress && runningJobId === activeJobProgress.jobId && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800">{activeJobProgress.status}</span>
            <div className="flex items-center space-x-2">
              <span className="font-mono font-bold text-indigo-600">{activeJobProgress.progress}%</span>
              {activeJobProgress.progress > 0 && activeJobProgress.progress < 100 && onCancelJob && (
                <button
                  type="button"
                  onClick={() => onCancelJob(runningJobId)}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all ${activeJobProgress.error ? 'bg-rose-500' : 'bg-indigo-600'}`}
              style={{ width: `${activeJobProgress.progress}%` }}
            />
          </div>
          {activeJobProgress.error && <p className="text-rose-600">{activeJobProgress.error}</p>}
          {activeJobProgress.outputPath && activeJobProgress.progress === 100 && (
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => window.fileForge?.openFile(activeJobProgress.outputPath!)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Output</span>
              </button>
              <button
                type="button"
                onClick={() => window.fileForge?.openPathInExplorer(activeJobProgress.outputPath!)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Open Folder</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {files.length === 0 ? (
            <div
              onClick={onSelectFiles}
              className="rounded-3xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-white p-12 text-center cursor-pointer transition-all shadow-xs"
            >
              <UploadCloud className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">Select file(s) for {meta.title}</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Click here or use Add Files in the header. Original files are always preserved.
              </p>
              <button type="button" className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold cursor-pointer">
                + Browse Files
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {files.map((file) => (
                <div key={file.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between">
                  <div className="flex items-center space-x-3 truncate pr-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 font-bold text-xs uppercase">
                      {file.extension || 'FILE'}
                    </div>
                    <div className="truncate">
                      <h3 className="text-xs font-bold text-slate-800 truncate">{file.name}</h3>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {formatFileSize(file.size)} • {file.path}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => window.fileForge?.openPathInExplorer(file.path)}
                      className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Locate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFile(file.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Archive Preview Panel */}
              {moduleId === 'archives' && archiveEntries.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>Archive Contents ({archiveEntries.length} entries)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedEntries(
                          selectedEntries.size === archiveEntries.length
                            ? new Set()
                            : new Set(archiveEntries.map((e) => e.name))
                        )
                      }
                      className="text-indigo-600 font-semibold cursor-pointer"
                    >
                      {selectedEntries.size === archiveEntries.length ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs font-mono">
                    {archiveEntries.map((entry) => (
                      <label key={entry.name} className="py-1.5 flex items-center justify-between cursor-pointer">
                        <span className="flex items-center space-x-2 truncate">
                          <input
                            type="checkbox"
                            checked={selectedEntries.has(entry.name)}
                            onChange={() =>
                              setSelectedEntries((prev) => {
                                const next = new Set(prev);
                                if (next.has(entry.name)) next.delete(entry.name);
                                else next.add(entry.name);
                                return next;
                              })
                            }
                          />
                          <span className="truncate">{entry.name}</span>
                        </span>
                        <span className="text-slate-400 shrink-0 ml-2">{formatFileSize(entry.size)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Panel */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-4 h-fit text-xs">
          <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
            <Settings2 className="w-4 h-4 text-indigo-600" />
            <span>Studio Parameters</span>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-700">Target Action / Format</label>
            <select
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-800"
            >
              {meta.supportedOutputs.map((out) => (
                <option key={out} value={out}>
                  {out}
                </option>
              ))}
            </select>
          </div>

          {moduleId === 'images' && (
            <div className="space-y-3">
              <div>
                <label className="font-bold text-slate-700">Quality ({imgQuality}%)</label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={imgQuality}
                  onChange={(e) => setImgQuality(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Width (px)"
                  value={imgWidth}
                  onChange={(e) => setImgWidth(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
                />
                <input
                  type="number"
                  placeholder="Height (px)"
                  value={imgHeight}
                  onChange={(e) => setImgHeight(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
                />
              </div>
              <select
                value={imgRotate}
                onChange={(e) => setImgRotate(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
              >
                <option value={0}>Rotation: None</option>
                <option value={90}>Rotate 90°</option>
                <option value={180}>Rotate 180°</option>
                <option value={270}>Rotate 270°</option>
              </select>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" checked={maintainAspect} onChange={(e) => setMaintainAspect(e.target.checked)} />
                <span>Preserve aspect ratio</span>
              </label>
              <div className="flex space-x-4">
                <label className="flex items-center space-x-1.5 cursor-pointer">
                  <input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} />
                  <span>Flip H</span>
                </label>
                <label className="flex items-center space-x-1.5 cursor-pointer">
                  <input type="checkbox" checked={flipV} onChange={(e) => setFlipV(e.target.checked)} />
                  <span>Flip V</span>
                </label>
              </div>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" checked={stripMetadata} onChange={(e) => setStripMetadata(e.target.checked)} />
                <span>Remove EXIF & metadata</span>
              </label>
              {outputFormat.startsWith('PDF') && files.length > 1 && (
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={combineImagesToPdf} onChange={(e) => setCombineImagesToPdf(e.target.checked)} />
                  <span>Combine all {files.length} images into 1 PDF</span>
                </label>
              )}
            </div>
          )}

          {(moduleId === 'videos' || moduleId === 'audio') && (
            <div className="space-y-3">
              {moduleId === 'videos' && (
                <>
                  <div>
                    <label className="font-bold text-slate-700">Compression CRF ({crf})</label>
                    <input type="range" min={16} max={36} value={crf} onChange={(e) => setCrf(Number(e.target.value))} className="w-full" />
                  </div>
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  >
                    <option value="">Original Resolution</option>
                    <option value="1920x1080">1080p (1920x1080)</option>
                    <option value="1280x720">720p (1280x720)</option>
                    <option value="854x480">480p (854x480)</option>
                  </select>
                </>
              )}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Audio Bitrate</label>
                <select
                  value={audioBitrate}
                  onChange={(e) => setAudioBitrate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                >
                  <option value="96k">96 kbps (Compact)</option>
                  <option value="128k">128 kbps (Standard)</option>
                  <option value="192k">192 kbps (High)</option>
                  <option value="320k">320 kbps (Max MP3)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Trim Start (00:00:05)"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-mono"
                />
                <input
                  type="text"
                  placeholder="Trim End (00:00:20)"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-mono"
                />
              </div>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" checked={normalizeAudio} onChange={(e) => setNormalizeAudio(e.target.checked)} />
                <span>Normalize audio loudness</span>
              </label>
            </div>
          )}

          {moduleId === 'archives' && (
            <div>
              <label className="font-bold text-slate-700 block mb-1">Compression Level ({compressionLevel})</label>
              <input
                type="range"
                min={0}
                max={9}
                value={compressionLevel}
                onChange={(e) => setCompressionLevel(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          {moduleId === 'student-studio' && (
            <div className="space-y-2">
              <select
                value={studentNup}
                onChange={(e) => setStudentNup(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
              >
                <option value={2}>2-Up Sheet Layout</option>
                <option value={4}>4-Up Sheet Layout</option>
              </select>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input type="checkbox" checked={studentGray} onChange={(e) => setStudentGray(e.target.checked)} />
                <span>Ink-saving grayscale print</span>
              </label>
            </div>
          )}

          <div>
            <label className="font-bold text-slate-700 block mb-1">Output Folder (optional)</label>
            <div className="flex space-x-2">
              <input
                type="text"
                readOnly
                value={outputDir || 'Same folder as input file'}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-slate-500"
              />
              <button
                type="button"
                onClick={async () => {
                  const dir = await window.fileForge?.selectOutputFolder();
                  if (dir) setOutputDir(dir);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
              >
                Browse
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={isRoadmapModule || files.length === 0}
            onClick={handleExecute}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            {isRoadmapModule ? 'Planned Feature' : 'Execute Offline Operation'}
          </button>
        </div>
      </div>
    </div>
  );
};
