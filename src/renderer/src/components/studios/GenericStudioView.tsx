import React from 'react';
import { FileItem, ModuleId } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { ArrowLeft, Play, Settings2, FolderCheck, AlertCircle } from 'lucide-react';

interface StudioMeta {
  title: string;
  tagline: string;
  description: string;
  supportedOutputs: string[];
}

const STUDIO_METAS: Record<string, StudioMeta> = {
  documents: {
    title: 'Document Studio',
    tagline: 'High-Fidelity Document Transformation',
    description: 'Convert between PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), TXT, Markdown and HTML without cloud servers.',
    supportedOutputs: ['PDF', 'DOCX', 'TXT', 'MD', 'HTML', 'XLSX']
  },
  'pdf-tools': {
    title: 'PDF Studio',
    tagline: 'Complete PDF Manipulation & Security Suite',
    description: 'Merge multiple PDFs, split by pages, compress to target file size, inject watermarks, reorder pages and sanitize metadata.',
    supportedOutputs: ['Merged PDF', 'Split PDF', 'Compressed PDF', 'Images (PNG/JPG)']
  },
  images: {
    title: 'Image Studio',
    tagline: 'Offline Batch Image Processing & Optimization',
    description: 'Batch convert PNG, JPG, WEBP, SVG, compress to target file sizes, crop, resize and strip sensitive EXIF location data.',
    supportedOutputs: ['PNG', 'JPG', 'WEBP', 'BMP', 'ICO', 'PDF']
  },
  videos: {
    title: 'Video Studio',
    tagline: 'Offline FFmpeg Video Compressor & Transcoder',
    description: 'Convert video formats (MP4, MKV, AVI, WEBM), compress videos for email / web, extract audio, and generate animated GIFs.',
    supportedOutputs: ['MP4', 'WEBM', 'GIF', 'MP3', 'WAV']
  },
  audio: {
    title: 'Audio Studio',
    tagline: 'High-Quality Audio Processing & Normalization',
    description: 'Transcode audio formats (MP3, WAV, FLAC, AAC, OGG), adjust bitrates, normalize volumes, and trim tracks.',
    supportedOutputs: ['MP3', 'WAV', 'FLAC', 'AAC', 'OGG']
  },
  archives: {
    title: 'Archive Studio',
    tagline: 'Safe Archive Creation & Extraction',
    description: 'Create and extract ZIP, TAR, 7Z and GZ archives with safe decompression and zip bomb defenses.',
    supportedOutputs: ['ZIP', '7Z', 'TAR', 'GZ']
  },
  'developer-tools': {
    title: 'Developer Studio',
    tagline: 'Data Format Conversion, Code Syntax & Cryptography',
    description: 'Transform JSON, XML, YAML, CSV bidirectional, generate SHA-256 hashes, test Base64 encoding and format code to PDF.',
    supportedOutputs: ['JSON', 'XML', 'YAML', 'CSV', 'PDF']
  },
  'ai-studio': {
    title: 'Offline AI Studio',
    tagline: 'Local LLM & Document Intelligence',
    description: 'Chat with your local PDFs and documents, perform retrieval-augmented question answering, and generate flashcards offline.',
    supportedOutputs: ['Summary Notes', 'Q&A Citations', 'Flashcards']
  },
  'ocr-studio': {
    title: 'OCR Studio',
    tagline: 'Offline Optical Character Recognition',
    description: 'Recognize printed and typed text from scans, images and receipts, outputting searchable PDFs or editable Word documents.',
    supportedOutputs: ['Searchable PDF', 'DOCX', 'TXT', 'CSV']
  },
  'student-studio': {
    title: 'Student Studio',
    tagline: 'Academic Toolkit & Submission Optimizer',
    description: 'Compile assignment packs, format lecture slides to PDF, optimize print layouts, and condense notes.',
    supportedOutputs: ['Compiled Study Pack', 'Print-Optimized PDF']
  },
  security: {
    title: 'Security & Privacy Studio',
    tagline: 'Authenticated Encryption & Redaction',
    description: 'AES-256 local file encryption, permanent PDF content redaction, EXIF location scrubbing, and SHA-256 checksum verification.',
    supportedOutputs: ['Encrypted File', 'Redacted PDF', 'Scrubbed File']
  },
  automation: {
    title: 'Automation Studio',
    tagline: 'Visual Workflow Builder & Folder Watcher',
    description: 'Build chained multi-step processing pipelines and monitor local folders to automatically convert incoming files.',
    supportedOutputs: ['Workflow Pipeline', 'Watched Directory']
  },
  'file-manager': {
    title: 'Smart File Manager',
    tagline: 'Duplicate Detection & Storage Analysis',
    description: 'Identify content-based duplicates, detect mismatched file extensions, and inspect local storage usage statistics.',
    supportedOutputs: ['Deduplication Report', 'Cleaned Directory']
  },
  presets: {
    title: 'Smart Presets',
    tagline: 'Configured Profiles for Government, Jobs & Portals',
    description: 'Ready-made profiles for college uploads, government recruitment portals, passport photos, and social media specifications.',
    supportedOutputs: ['Portal Compliant PDF', 'Standard Photo']
  },
  history: {
    title: 'Conversion History',
    tagline: 'Local Conversion Logs',
    description: 'Review your recent conversions, open output destinations, inspect file savings, and manage your local history.',
    supportedOutputs: ['History Log']
  },
  settings: {
    title: 'Settings',
    tagline: 'Application Preferences & Toolpaths',
    description: 'Manage output folder defaults, local hardware acceleration preferences, theme options and installed engine checks.',
    supportedOutputs: ['App Settings']
  },
  about: {
    title: 'About FileForge',
    tagline: 'Universal Offline File Processing & AI Studio',
    description: 'FileForge is an open-source, privacy-first desktop application designed for 100% local file processing without cloud servers.',
    supportedOutputs: ['v0.0.1 Foundation']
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
    supportedOutputs: ['Default Format']
  };

  const [selectedFormat, setSelectedFormat] = React.useState<string>(meta.supportedOutputs[0]);

  return (
    <div className="space-y-6">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center space-x-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>
        <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-mono">
          Module: {moduleId}
        </span>
      </div>

      {/* Header Info */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
        <h2 className="text-xl font-bold text-white">{meta.title}</h2>
        <p className="text-xs font-medium text-brand-400">{meta.tagline}</p>
        <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">{meta.description}</p>
      </div>

      {/* Studio Action Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Input Files */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-white">Input Files ({files.length})</h3>
            <button
              onClick={onSelectFiles}
              className="text-xs text-brand-400 hover:text-brand-300 transition-colors"
            >
              + Add Files
            </button>
          </div>

          {files.length === 0 ? (
            <div
              onClick={onSelectFiles}
              className="border-2 border-dashed border-slate-800 rounded-xl p-8 text-center cursor-pointer hover:border-slate-700 bg-slate-900/30"
            >
              <FolderCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-xs text-slate-300 font-medium">No files selected for {meta.title}</p>
              <p className="text-[11px] text-slate-400 mt-1">Click to browse and add files from your computer</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                >
                  <div className="truncate pr-3">
                    <p className="text-slate-200 font-medium truncate">{file.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {formatFileSize(file.size)} • {file.path}
                    </p>
                  </div>
                  <button
                    onClick={() => onRemoveFile(file.id)}
                    className="text-xs text-slate-400 hover:text-rose-400 shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Conversion Settings Panel */}
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center space-x-1.5 text-xs font-semibold text-white">
              <Settings2 className="w-4 h-4 text-brand-400" />
              <span>Conversion Settings</span>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-400">Target Output Format</label>
              <select
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
              >
                {meta.supportedOutputs.map((out) => (
                  <option key={out} value={out}>
                    {out}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 space-y-1 text-[11px] text-slate-400">
              <div className="flex items-center space-x-1.5 text-brand-400 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Offline Engine Ready</span>
              </div>
              <p>Files are processed purely in local memory and disk without remote transfers.</p>
            </div>

            <button
              disabled={files.length === 0}
              onClick={() => onStartConversion(selectedFormat.toLowerCase())}
              className={`w-full flex items-center justify-center space-x-2 py-2.5 rounded-lg text-xs font-semibold shadow-md transition-all ${
                files.length === 0
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-brand-600 hover:bg-brand-500 text-white shadow-brand-500/20'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Execute {meta.title}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
