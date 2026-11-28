import React, { useState } from 'react';
import { FileItem, ModuleId } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  ArrowLeft,
  Play,
  Settings2,
  AlertCircle,
  FileCheck2,
  Trash2,
  UploadCloud,
  ShieldCheck,
  Layers,
  Sparkles
} from 'lucide-react';

interface StudioMeta {
  title: string;
  tagline: string;
  description: string;
  supportedOutputs: string[];
  engine: string;
}

const STUDIO_METAS: Record<string, StudioMeta> = {
  documents: {
    title: 'Document Studio',
    tagline: 'High-Fidelity Offline Document Transformation',
    description: 'Convert between PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), TXT, Markdown and HTML without cloud servers.',
    supportedOutputs: ['PDF', 'DOCX', 'TXT', 'MD', 'HTML', 'XLSX'],
    engine: 'PyMuPDF + python-docx + openpyxl'
  },
  'pdf-tools': {
    title: 'PDF Studio',
    tagline: 'Complete Offline PDF Manipulation & Security Suite',
    description: 'Merge multiple PDFs, split by pages, compress to target file size, inject watermarks, reorder pages, and sanitize metadata.',
    supportedOutputs: ['Merged PDF', 'Split PDF', 'Compressed PDF', 'Images (PNG/JPG)', 'Print 2-Up'],
    engine: 'PyMuPDF (fitz) Engine'
  },
  images: {
    title: 'Image Studio',
    tagline: 'Offline Batch Image Processing & Optimization',
    description: 'Batch convert PNG, JPG, WEBP, SVG, compress to target file sizes, crop, resize, and strip sensitive EXIF location data.',
    supportedOutputs: ['PNG', 'JPG', 'WEBP', 'BMP', 'ICO', 'PDF'],
    engine: 'Pillow (PIL) + PyMuPDF'
  },
  videos: {
    title: 'Video Studio',
    tagline: 'Offline FFmpeg Video Compressor & Transcoder',
    description: 'Convert video formats (MP4, MKV, AVI, WEBM), compress videos for email / web, extract audio, and generate animated GIFs.',
    supportedOutputs: ['MP4', 'WEBM', 'GIF', 'MP3', 'WAV'],
    engine: 'Static Bundled FFmpeg'
  },
  audio: {
    title: 'Audio Studio',
    tagline: 'High-Quality Audio Processing & Normalization',
    description: 'Transcode audio formats (MP3, WAV, FLAC, AAC, OGG), adjust bitrates, normalize volumes, and trim tracks.',
    supportedOutputs: ['MP3', 'WAV', 'FLAC', 'AAC', 'OGG'],
    engine: 'Static Bundled FFmpeg'
  },
  archives: {
    title: 'Archive Studio',
    tagline: 'Safe Archive Creation & Extraction',
    description: 'Create and extract ZIP, TAR, 7Z and GZ archives with safe decompression and zip bomb defenses.',
    supportedOutputs: ['ZIP', '7Z', 'TAR', 'GZ'],
    engine: 'Python zipfile + tarfile'
  },
  'developer-tools': {
    title: 'Developer Studio',
    tagline: 'Data Format Conversion, Code Syntax & Cryptography',
    description: 'Transform JSON, XML, YAML, CSV bidirectional, generate SHA-256 hashes, test Base64 encoding and format code to PDF.',
    supportedOutputs: ['JSON', 'XML', 'YAML', 'CSV', 'PDF', 'SHA-256'],
    engine: 'Python json + yaml + pygments + fitz'
  },
  'ai-studio': {
    title: 'Offline AI Studio',
    tagline: 'Local LLM & Document Intelligence',
    description: 'Chat with your local PDFs and documents, perform retrieval-augmented question answering, and generate flashcards offline.',
    supportedOutputs: ['Summary Notes', 'Q&A Citations', 'Flashcards'],
    engine: 'Local Ollama / Llama.cpp (Optional)'
  },
  'ocr-studio': {
    title: 'OCR Studio',
    tagline: 'Offline Optical Character Recognition',
    description: 'Recognize printed and typed text from scans, images and receipts, outputting searchable PDFs or editable Word documents.',
    supportedOutputs: ['Searchable PDF', 'DOCX', 'TXT', 'CSV'],
    engine: 'Tesseract OCR / PaddleOCR'
  },
  'student-studio': {
    title: 'Student Studio',
    tagline: 'Academic Toolkit & Submission Optimizer',
    description: 'Compile assignment packs, format lecture slides to PDF, optimize print layouts, and condense notes.',
    supportedOutputs: ['Compiled Study Pack', 'Print-Optimized PDF'],
    engine: 'Multi-Engine Pipeline'
  },
  security: {
    title: 'Security & Privacy Studio',
    tagline: 'Authenticated Encryption & Redaction',
    description: 'AES-256 local file encryption, permanent PDF content redaction, EXIF location scrubbing, and SHA-256 checksum verification.',
    supportedOutputs: ['Encrypted File', 'Redacted PDF', 'Scrubbed File'],
    engine: 'AES-256-GCM + PyMuPDF'
  },
  automation: {
    title: 'Automation Studio',
    tagline: 'Visual Workflow Builder & Folder Watcher',
    description: 'Build chained multi-step processing pipelines and monitor local folders to automatically convert incoming files.',
    supportedOutputs: ['Workflow Pipeline', 'Watched Directory'],
    engine: 'Local Process Queue'
  },
  'file-manager': {
    title: 'Smart File Manager',
    tagline: 'Duplicate Detection & Storage Analysis',
    description: 'Identify content-based duplicates, detect mismatched file extensions, and inspect local storage usage statistics.',
    supportedOutputs: ['Deduplication Report', 'Cleaned Directory'],
    engine: 'SHA-256 Chunk Hashing'
  },
  presets: {
    title: 'Smart Presets',
    tagline: 'Configured Profiles for Government, Jobs & Portals',
    description: 'Ready-made profiles for college uploads, government recruitment portals, passport photos, and social media specifications.',
    supportedOutputs: ['Portal Compliant PDF', 'Standard Photo'],
    engine: 'Pre-Tuned Profiles'
  },
  history: {
    title: 'Conversion History',
    tagline: 'Local Conversion Logs',
    description: 'Review your recent conversions, open output destinations, inspect file savings, and manage your local history.',
    supportedOutputs: ['History Log'],
    engine: 'SQLite WASM'
  },
  settings: {
    title: 'Settings',
    tagline: 'Application Preferences & Toolpaths',
    description: 'Manage output folder defaults, local hardware acceleration preferences, theme options and installed engine checks.',
    supportedOutputs: ['App Settings'],
    engine: 'Configuration Store'
  },
  about: {
    title: 'About FileForge',
    tagline: 'Universal Offline File Processing & AI Studio',
    description: 'FileForge is an open-source, privacy-first desktop application designed for 100% local file processing without cloud servers.',
    supportedOutputs: ['v0.3.0 Production'],
    engine: 'FileForge Desktop'
  }
};

interface GenericStudioViewProps {
  moduleId: ModuleId;
  files: FileItem[];
  onBack: () => void;
  onSelectFiles: () => void;
  onRemoveFile: (id: string) => void;
  onStartConversion: (targetFormat?: string) => void;
}

export const GenericStudioView: React.FC<GenericStudioViewProps> = ({
  moduleId,
  files,
  onBack,
  onSelectFiles,
  onRemoveFile,
  onStartConversion
}) => {
  const meta = STUDIO_METAS[moduleId] || {
    title: 'Studio',
    tagline: 'Offline Processing Tool',
    description: 'Select your files to begin offline conversion.',
    supportedOutputs: ['Default Format'],
    engine: 'Standard Engine'
  };

  const [selectedFormat, setSelectedFormat] = useState<string>(meta.supportedOutputs[0]);
  const [qualityMode, setQualityMode] = useState<'fast' | 'balanced' | 'high'>('balanced');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleExecute = async () => {
    setIsProcessing(true);
    try {
      await onStartConversion(selectedFormat.toLowerCase());
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Navigation */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <button
          onClick={onBack}
          className="flex items-center space-x-2 text-xs font-medium text-slate-400 hover:text-white transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition-transform" />
          <span>Back to Dashboard</span>
        </button>

        <div className="flex items-center space-x-2">
          <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>100% Offline Engine</span>
          </span>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 font-mono">
            {meta.engine}
          </span>
        </div>
      </div>

      {/* Header Info Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-slate-950 border border-slate-800/80 p-6 shadow-xl backdrop-blur-md">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center space-x-2 text-xs font-semibold text-brand-400 uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{meta.tagline}</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">{meta.title}</h1>
          <p className="text-xs text-slate-300/90 leading-relaxed max-w-2xl">{meta.description}</p>
        </div>
      </div>

      {/* Studio Work Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Input Files & Queue Management */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-brand-400" />
              <h2 className="text-sm font-bold text-white">Files in Queue ({files.length})</h2>
            </div>
            <button
              onClick={onSelectFiles}
              className="text-xs font-semibold text-brand-400 hover:text-brand-300 transition-colors flex items-center space-x-1"
            >
              <span>+ Add More Files</span>
            </button>
          </div>

          {files.length === 0 ? (
            <div
              onClick={onSelectFiles}
              className="group border-2 border-dashed border-slate-800 hover:border-brand-500/50 rounded-2xl p-10 text-center cursor-pointer bg-slate-900/40 hover:bg-slate-900/70 transition-all duration-300"
            >
              <div className="w-12 h-12 rounded-xl bg-slate-800/80 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform text-slate-400 group-hover:text-brand-400">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-200">No files selected for {meta.title}</p>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Click here or drag and drop any supported files to process them offline with zero remote servers.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/80 hover:border-slate-700/80 transition-all duration-200 text-xs shadow-sm"
                >
                  <div className="flex items-center space-x-3 truncate pr-3">
                    <div className="w-8 h-8 rounded-lg bg-brand-500/10 border border-brand-500/20 flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-4 h-4 text-brand-400" />
                    </div>
                    <div className="truncate">
                      <p className="text-slate-200 font-semibold truncate">{file.name}</p>
                      <p className="text-[11px] text-slate-400 font-mono flex items-center space-x-2 mt-0.5">
                        <span>{formatFileSize(file.size)}</span>
                        <span>•</span>
                        <span className="truncate max-w-[280px]" title={file.path}>
                          {file.path}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onRemoveFile(file.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                    title="Remove from queue"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Col: Conversion Settings & Controls Panel */}
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/80 space-y-5 shadow-lg backdrop-blur-md">
            <div className="flex items-center space-x-2 text-xs font-bold text-white uppercase tracking-wider border-b border-slate-800/80 pb-3">
              <Settings2 className="w-4 h-4 text-brand-400" />
              <span>Conversion Settings</span>
            </div>

            {/* Target Output Selection */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">Target Output Mode / Format</label>
              <div className="grid grid-cols-2 gap-2">
                {meta.supportedOutputs.map((out) => (
                  <button
                    key={out}
                    type="button"
                    onClick={() => setSelectedFormat(out)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all text-left truncate ${
                      selectedFormat === out
                        ? 'bg-brand-500 text-white shadow-md shadow-brand-500/30 border border-brand-400'
                        : 'bg-slate-950/80 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {out}
                  </button>
                ))}
              </div>
            </div>

            {/* Quality Presets */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">Optimization Profile</label>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
                {(['fast', 'balanced', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQualityMode(q)}
                    className={`py-1.5 text-[11px] font-semibold capitalize rounded-lg transition-all ${
                      qualityMode === q
                        ? 'bg-brand-500/20 text-brand-300 border border-brand-500/30'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Privacy & Engine Status */}
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex items-center space-x-1.5 text-brand-400 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Isolated Local Processing</span>
              </div>
              <p className="leading-relaxed">
                Files are processed entirely on your local machine. Output files are placed in your system default Downloads directory.
              </p>
            </div>

            {/* Action Execution Button */}
            <button
              disabled={files.length === 0 || isProcessing}
              onClick={handleExecute}
              className={`w-full flex items-center justify-center space-x-2 py-3 rounded-xl text-xs font-bold shadow-lg transition-all ${
                files.length === 0 || isProcessing
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/40'
                  : 'bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white shadow-brand-500/25 hover:scale-[1.02]'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isProcessing ? 'Processing Locally...' : `Convert ${files.length} File(s)`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
