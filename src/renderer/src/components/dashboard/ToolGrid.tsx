import React, { useState } from 'react';
import { ModuleId } from '@shared/types';
import {
  FileText,
  FileStack,
  Image as ImageIcon,
  Film,
  Music,
  Archive,
  Code2,
  Sparkles,
  ScanText,
  GraduationCap,
  ShieldCheck,
  Workflow,
  ArrowUpRight,
  Sparkle
} from 'lucide-react';

interface ToolGridProps {
  onSelectStudio: (id: ModuleId) => void;
  searchFilter?: string;
}

interface ToolCard {
  id: ModuleId;
  title: string;
  category: 'Documents' | 'Media' | 'Developer' | 'Security' | 'AI';
  description: string;
  formats: string[];
  icon: React.ElementType;
  gradient: string;
  accentColor: string;
  badge?: string;
}

const TOOLS: ToolCard[] = [
  {
    id: 'documents',
    title: 'Document Studio',
    category: 'Documents',
    description: 'High-fidelity bidirectional conversion between PDF, DOCX, TXT, RTF, XLSX, PPTX, HTML and Markdown.',
    formats: ['PDF', 'DOCX', 'TXT', 'MD', 'HTML'],
    icon: FileText,
    gradient: 'from-blue-600/20 via-blue-500/10 to-cyan-500/10',
    accentColor: 'text-blue-400 group-hover:border-blue-500/40'
  },
  {
    id: 'pdf-tools',
    title: 'PDF Studio',
    category: 'Documents',
    description: 'Merge, split, deflate compress, watermark, rotate, reorder, permanent redact, and print optimizer.',
    formats: ['Merge', 'Split', 'Compress', 'Redact', 'Print 2-Up'],
    icon: FileStack,
    gradient: 'from-rose-600/20 via-rose-500/10 to-orange-500/10',
    accentColor: 'text-rose-400 group-hover:border-rose-500/40',
    badge: 'Popular'
  },
  {
    id: 'images',
    title: 'Image Studio',
    category: 'Media',
    description: 'Batch convert, resize, quality compress, crop, remove background, strip EXIF data, and PDF export.',
    formats: ['JPG', 'PNG', 'WEBP', 'SVG', 'ICO', 'TIFF'],
    icon: ImageIcon,
    gradient: 'from-emerald-600/20 via-emerald-500/10 to-teal-500/10',
    accentColor: 'text-emerald-400 group-hover:border-emerald-500/40'
  },
  {
    id: 'videos',
    title: 'Video Studio',
    category: 'Media',
    description: 'Static FFmpeg transcode MP4, MKV, AVI, WEBM, target size compression, audio extraction, and animated GIF.',
    formats: ['MP4', 'MKV', 'WEBM', 'GIF', 'Compress'],
    icon: Film,
    gradient: 'from-purple-600/20 via-purple-500/10 to-pink-500/10',
    accentColor: 'text-purple-400 group-hover:border-purple-500/40'
  },
  {
    id: 'audio',
    title: 'Audio Studio',
    category: 'Media',
    description: 'Transcode MP3, WAV, FLAC, AAC, OGG, peak normalization, bitrate customization, and video soundtrack strip.',
    formats: ['MP3', 'WAV', 'FLAC', 'AAC', 'Normalize'],
    icon: Music,
    gradient: 'from-amber-600/20 via-amber-500/10 to-yellow-500/10',
    accentColor: 'text-amber-400 group-hover:border-amber-500/40'
  },
  {
    id: 'archives',
    title: 'Archive Studio',
    category: 'Developer',
    description: 'Create and extract ZIP, TAR, GZ archives with safe traversal paths and zip decompression bomb protection.',
    formats: ['ZIP', '7Z', 'TAR', 'GZ', 'Bomb Defense'],
    icon: Archive,
    gradient: 'from-indigo-600/20 via-indigo-500/10 to-violet-500/10',
    accentColor: 'text-indigo-400 group-hover:border-indigo-500/40'
  },
  {
    id: 'developer-tools',
    title: 'Developer Studio',
    category: 'Developer',
    description: 'Bidirectional JSON, XML, YAML, CSV converters, SHA-256 / MD5 cryptographic hashes, and syntax PDF exports.',
    formats: ['JSON', 'XML', 'YAML', 'CSV', 'SHA-256'],
    icon: Code2,
    gradient: 'from-sky-600/20 via-sky-500/10 to-blue-500/10',
    accentColor: 'text-sky-400 group-hover:border-sky-500/40'
  },
  {
    id: 'ocr-studio',
    title: 'OCR Studio',
    category: 'AI',
    description: 'Extract printed and handwritten text from scanned documents, receipts and images to Word, TXT or PDF.',
    formats: ['Scan to TXT', 'Scan to DOCX', 'Multi-Language'],
    icon: ScanText,
    gradient: 'from-fuchsia-600/20 via-fuchsia-500/10 to-rose-500/10',
    accentColor: 'text-fuchsia-400 group-hover:border-fuchsia-500/40'
  },
  {
    id: 'student-studio',
    title: 'Student Studio',
    category: 'Documents',
    description: 'Combine multi-format assignment bundles, lecture slides, optimize print layouts, and compile study packs.',
    formats: ['Study Packs', '2-Up / 4-Up Sheets', 'Slide Bundles'],
    icon: GraduationCap,
    gradient: 'from-brand-600/20 via-brand-500/10 to-indigo-500/10',
    accentColor: 'text-brand-400 group-hover:border-brand-500/40',
    badge: 'Academic'
  },
  {
    id: 'security',
    title: 'Security & Privacy',
    category: 'Security',
    description: 'Local AES-256-GCM file encryption, irreversible PDF redaction, EXIF GPS wiping, and file integrity verification.',
    formats: ['AES-256', 'Sanitize', 'EXIF Scrub', 'Integrity'],
    icon: ShieldCheck,
    gradient: 'from-emerald-600/20 via-green-500/10 to-teal-500/10',
    accentColor: 'text-emerald-400 group-hover:border-emerald-500/40'
  },
  {
    id: 'automation',
    title: 'Automation Studio',
    category: 'Developer',
    description: 'Visual multi-step file pipelines, automatic directory hot-folder monitoring, and chained conversions.',
    formats: ['Pipelines', 'Hot-Folder Watch', 'Batch Rules'],
    icon: Workflow,
    gradient: 'from-orange-600/20 via-orange-500/10 to-amber-500/10',
    accentColor: 'text-orange-400 group-hover:border-orange-500/40'
  },
  {
    id: 'ai-studio',
    title: 'Offline AI Studio',
    category: 'AI',
    description: 'Chat with local PDF documents, offline RAG citations, document summarization, and flashcard generation.',
    formats: ['Chat with PDF', 'Local RAG', 'Summarize'],
    icon: Sparkles,
    gradient: 'from-pink-600/20 via-pink-500/10 to-indigo-500/10',
    accentColor: 'text-pink-400 group-hover:border-pink-500/40',
    badge: '100% Offline'
  }
];

const CATEGORIES = ['All', 'Documents', 'Media', 'Developer', 'Security', 'AI'] as const;

export const ToolGrid: React.FC<ToolGridProps> = ({ onSelectStudio, searchFilter = '' }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const filtered = TOOLS.filter((t) => {
    // Filter by Category
    if (selectedCategory !== 'All' && t.category !== selectedCategory) {
      return false;
    }

    // Filter by Search Query
    if (!searchFilter) return true;
    const q = searchFilter.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.formats.some((f) => f.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      {/* Header and Category Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center space-x-2">
            <span>Specialized Offline Studios</span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
              {filtered.length} Available
            </span>
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Click any studio to configure offline parameters, batch queue files, and execute.
          </p>
        </div>

        {/* Category Pills */}
        <div className="flex items-center space-x-1 overflow-x-auto pb-1 sm:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                selectedCategory === cat
                  ? 'bg-brand-500 text-white shadow-sm shadow-brand-500/30'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Tool Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.id}
              onClick={() => onSelectStudio(tool.id)}
              className="group relative p-4 rounded-2xl bg-slate-900/60 hover:bg-slate-850/80 border border-slate-800/80 hover:border-slate-700/90 cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/40 backdrop-blur-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.gradient} border border-slate-700/40 flex items-center justify-center transition-transform duration-300 group-hover:scale-110 shadow-md`}
                  >
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  
                  <div className="flex items-center space-x-1.5">
                    {tool.badge && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/20 border border-brand-500/30 text-brand-300 font-semibold flex items-center space-x-1">
                        <Sparkle className="w-2.5 h-2.5 fill-current" />
                        <span>{tool.badge}</span>
                      </span>
                    )}
                    <span className="text-slate-600 group-hover:text-brand-400 transition-colors">
                      <ArrowUpRight className="w-4 h-4 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      {tool.category}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white group-hover:text-brand-400 transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {tool.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-3 border-t border-slate-800/60">
                <div className="flex flex-wrap gap-1">
                  {tool.formats.map((fmt) => (
                    <span
                      key={fmt}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-950/70 text-slate-300 border border-slate-800 font-mono"
                    >
                      {fmt}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
