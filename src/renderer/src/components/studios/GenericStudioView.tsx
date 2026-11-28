import React, { useState } from 'react';
import { FileItem, ModuleId } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  Settings2,
  Trash2,
  Eye,
  RefreshCw,
  Scissors,
  Minimize2,
  UploadCloud,
  ArrowLeft
} from 'lucide-react';

interface StudioMeta {
  title: string;
  tagline: string;
  category: string;
  description: string;
  supportedOutputs: string[];
  badges: string[];
}

const STUDIO_METAS: Record<string, StudioMeta> = {
  documents: {
    title: 'Document Studio',
    tagline: 'High-Fidelity Offline Document Transformation',
    category: 'DOCUMENT PROCESSING',
    description: 'Convert, extract, compress and manage documents (PDF, Word, Excel, PowerPoint, TXT, etc)',
    supportedOutputs: ['DOCX (Word Document)', 'PDF (Portable Document)', 'TXT (Plain Text)', 'XLSX (Spreadsheet)', 'MD (Markdown)'],
    badges: ['PDF', 'DOCX', 'XLSX', 'TXT']
  },
  'pdf-tools': {
    title: 'PDF Studio',
    tagline: 'Complete Offline PDF Suite',
    category: 'PDF MANIPULATION',
    description: 'Merge, split, compress, watermark, rotate, redact and reorder PDF pages offline.',
    supportedOutputs: ['Merged PDF', 'Split PDF', 'Compressed PDF', 'Images (PNG/JPG)', 'Print 2-Up'],
    badges: ['Merge', 'Split', 'Compress', 'Redact']
  },
  images: {
    title: 'Image Studio',
    tagline: 'Batch Image Processing & Optimization',
    category: 'IMAGE OPTIMIZATION',
    description: 'Batch convert, resize, quality compress, crop, and strip sensitive EXIF data.',
    supportedOutputs: ['PNG (Lossless)', 'JPG (Compressed)', 'WEBP (Web Ready)', 'BMP', 'ICO', 'PDF'],
    badges: ['PNG', 'JPG', 'WEBP', 'SVG']
  },
  videos: {
    title: 'Video Studio',
    tagline: 'Offline Video Transcoder & Compressor',
    category: 'VIDEO ENCODING',
    description: 'Convert video formats (MP4, MKV, AVI, WEBM), compress, extract audio, and make GIFs.',
    supportedOutputs: ['MP4 (H.264)', 'WEBM (VP9)', 'GIF (Animated)', 'MP3 (Audio Extract)', 'WAV'],
    badges: ['MP4', 'MKV', 'WEBM', 'GIF']
  },
  audio: {
    title: 'Audio Studio',
    tagline: 'High-Quality Audio Processing',
    category: 'AUDIO TRANSCODE',
    description: 'Transcode audio formats (MP3, WAV, FLAC, AAC, OGG), normalize volume, and adjust bitrates.',
    supportedOutputs: ['MP3 (Standard)', 'WAV (Uncompressed)', 'FLAC (Lossless)', 'AAC', 'OGG'],
    badges: ['MP3', 'WAV', 'FLAC', 'AAC']
  },
  archives: {
    title: 'Archive Studio',
    tagline: 'Safe Archive Creation & Extraction',
    category: 'ARCHIVE MANAGEMENT',
    description: 'Create and extract ZIP, TAR, 7Z, and GZ archives with safe decompression bomb defense.',
    supportedOutputs: ['ZIP (Archive)', 'TAR (Tarball)', 'GZ (Compressed)', 'Extracted Folder'],
    badges: ['ZIP', 'TAR', '7Z', 'GZ']
  },
  'developer-tools': {
    title: 'Developer Studio',
    tagline: 'Data Formats, Syntax & Cryptography',
    category: 'DEVELOPER UTILITIES',
    description: 'Transform JSON, XML, YAML, CSV bidirectional, generate SHA-256 hashes, and format code to PDF.',
    supportedOutputs: ['JSON', 'XML', 'YAML', 'CSV', 'PDF (Syntax Highlighted)', 'Checksums'],
    badges: ['JSON', 'XML', 'YAML', 'CSV']
  },
  'student-studio': {
    title: 'Student Studio',
    tagline: 'Academic Submission Optimizer',
    category: 'ACADEMIC TOOLKIT',
    description: 'Bundle multi-format lecture slides, optimize print layouts (2-Up / 4-Up), and compile study packs.',
    supportedOutputs: ['Compiled Study Pack', 'Print-Optimized PDF (2-Up)', 'Print-Optimized PDF (4-Up)'],
    badges: ['Study Pack', '2-Up Print', '4-Up Print']
  },
  security: {
    title: 'Security & Privacy Studio',
    tagline: 'Authenticated Encryption & Redaction',
    category: 'SECURITY VAULT',
    description: 'AES-256-GCM file encryption, permanent PDF redaction, and EXIF location scrubbing.',
    supportedOutputs: ['Encrypted File (.enc)', 'Redacted PDF', 'Scrubbed File'],
    badges: ['AES-256', 'Redaction', 'EXIF Scrub']
  },
  automation: {
    title: 'Automation & Watcher',
    tagline: 'Visual Pipeline Builder & Folder Watcher',
    category: 'AUTOMATION PIPELINE',
    description: 'Build chained processing pipelines and monitor local folders to automatically convert files.',
    supportedOutputs: ['Watched Folder Pipeline', 'Batch Pipeline'],
    badges: ['Hot-Folder', 'Chained Batch']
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
    category: 'PROCESSING',
    description: 'Select your files to begin offline conversion.',
    supportedOutputs: ['DOCX', 'PDF', 'TXT'],
    badges: ['PDF', 'DOCX']
  };

  const [outputFormat, setOutputFormat] = useState(meta.supportedOutputs[0]);
  const [profile, setProfile] = useState<'Fast' | 'Balanced' | 'High'>('Balanced');
  const [preserveLayout, setPreserveLayout] = useState(true);
  const [extractImages, setExtractImages] = useState(false);
  const [activeTab, setActiveTab] = useState<'convert' | 'extract' | 'compress'>('convert');

  const selectedFile = files[0];

  const handleExecute = () => {
    // Extract base format name (e.g. "DOCX (Word Document)" -> "docx")
    const cleanFmt = outputFormat.split(' ')[0].toLowerCase();
    onStartConversion(cleanFmt);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Top Banner & Header (matching View 3 in Mockup) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center space-x-2 mb-1.5">
            <button
              onClick={onBack}
              className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-slate-100"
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

        {/* Format Badges */}
        <div className="flex items-center space-x-2">
          {meta.badges.map((b, i) => (
            <span
              key={b}
              className={`px-3 py-1 rounded-xl text-xs font-bold border ${
                i === 0
                  ? 'bg-rose-50 text-rose-600 border-rose-100'
                  : i === 1
                  ? 'bg-blue-50 text-blue-600 border-blue-100'
                  : i === 2
                  ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                  : 'bg-amber-50 text-amber-600 border-amber-100'
              }`}
            >
              {b}
            </span>
          ))}
        </div>
      </div>

      {/* Main 2-Column Studio Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: File Card & Quick Actions */}
        <div className="lg:col-span-2 space-y-5">
          {files.length === 0 ? (
            <div
              onClick={onSelectFiles}
              className="rounded-3xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-white p-12 text-center cursor-pointer transition-all shadow-xs"
            >
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto mb-3">
                <UploadCloud className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">No file selected for {meta.title}</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Click here or use Add Files to select a local document. Everything processes 100% offline.
              </p>
              <button
                type="button"
                className="mt-4 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-semibold shadow-xs"
              >
                + Browse File
              </button>
            </div>
          ) : (
            <>
              {/* Primary Selected File Card (from Mockup View 3) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
                <div className="flex items-center space-x-4 truncate pr-3">
                  <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0 font-bold text-xs uppercase">
                    {selectedFile.extension || 'FILE'}
                  </div>
                  <div className="truncate">
                    <h3 className="text-xs font-bold text-slate-800 truncate" title={selectedFile.name}>
                      {selectedFile.name}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      {selectedFile.extension.toUpperCase()} • {formatFileSize(selectedFile.size)} • Local File
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => {
                      if (window.fileForge && selectedFile.path) {
                        window.fileForge.openPathInExplorer(selectedFile.path);
                      }
                    }}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>

                  <button
                    onClick={() => onRemoveFile(selectedFile.id)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                    title="Remove file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Actions Bar (from Mockup View 3) */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">Quick Actions</p>
                <div className="grid grid-cols-3 gap-3">
                  <div
                    onClick={() => setActiveTab('convert')}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      activeTab === 'convert'
                        ? 'bg-indigo-50/70 border-indigo-300 text-indigo-700 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <RefreshCw className="w-4 h-4 text-indigo-600" />
                      <span className="text-xs font-bold">Convert</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Change file format</p>
                  </div>

                  <div
                    onClick={() => setActiveTab('extract')}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      activeTab === 'extract'
                        ? 'bg-purple-50/70 border-purple-300 text-purple-700 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <Scissors className="w-4 h-4 text-purple-600" />
                      <span className="text-xs font-bold">Extract</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Get text, images or data</p>
                  </div>

                  <div
                    onClick={() => setActiveTab('compress')}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${
                      activeTab === 'compress'
                        ? 'bg-emerald-50/70 border-emerald-300 text-emerald-700 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <Minimize2 className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold">Compress</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Reduce file size</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right 1 Col: Conversion Panel */}
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="flex items-center space-x-2 text-slate-900 font-bold text-sm border-b border-slate-100 pb-3">
              <Settings2 className="w-4 h-4 text-indigo-600" />
              <span>Conversion Panel</span>
            </div>

            {/* Output Format */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Output Format</label>
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400"
              >
                {meta.supportedOutputs.map((out) => (
                  <option key={out} value={out}>
                    {out}
                  </option>
                ))}
              </select>
            </div>

            {/* Optimization Profile */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Optimization Profile</label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                {(['Fast', 'Balanced', 'High'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProfile(p)}
                    className={`py-1.5 text-xs font-bold rounded-lg transition-all ${
                      profile === p
                        ? 'bg-white text-indigo-600 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Preserve layout & formatting</span>
                <button
                  type="button"
                  onClick={() => setPreserveLayout(!preserveLayout)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    preserveLayout ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      preserveLayout ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Extract images (if available)</span>
                <button
                  type="button"
                  onClick={() => setExtractImages(!extractImages)}
                  className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                    extractImages ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                      extractImages ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Convert Button */}
            <button
              disabled={files.length === 0}
              onClick={handleExecute}
              className={`w-full py-3 rounded-xl text-xs font-bold shadow-md transition-all ${
                files.length === 0
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-indigo-500/25 hover:scale-[1.01] cursor-pointer'
              }`}
            >
              Convert File
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
