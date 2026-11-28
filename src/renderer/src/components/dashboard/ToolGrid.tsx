import React from 'react';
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
  Workflow
} from 'lucide-react';

interface ToolGridProps {
  onSelectStudio: (id: ModuleId) => void;
  searchFilter?: string;
}

interface ToolCard {
  id: ModuleId;
  title: string;
  category: string;
  description: string;
  formats: string[];
  icon: React.ElementType;
  gradient: string;
  badge?: string;
}

const TOOLS: ToolCard[] = [
  {
    id: 'documents',
    title: 'Document Studio',
    category: 'Documents',
    description: 'Convert between PDF, DOCX, TXT, RTF, XLSX, PPTX, HTML and Markdown.',
    formats: ['PDF', 'DOCX', 'TXT', 'MD', 'HTML'],
    icon: FileText,
    gradient: 'from-blue-500/20 to-cyan-500/20'
  },
  {
    id: 'pdf-tools',
    title: 'PDF Studio',
    category: 'PDF Tools',
    description: 'Merge, split, compress, watermark, rotate, reorder, redact and encrypt PDFs.',
    formats: ['Merge', 'Split', 'Compress', 'Redact'],
    icon: FileStack,
    gradient: 'from-red-500/20 to-orange-500/20'
  },
  {
    id: 'images',
    title: 'Image Studio',
    category: 'Images',
    description: 'Batch convert, resize, compress, crop, remove background and remove EXIF.',
    formats: ['JPG', 'PNG', 'WEBP', 'SVG', 'ICO'],
    icon: ImageIcon,
    gradient: 'from-emerald-500/20 to-teal-500/20'
  },
  {
    id: 'videos',
    title: 'Video Studio',
    category: 'Video',
    description: 'Convert MP4, MKV, AVI, compress video to target size, trim, and create GIFs.',
    formats: ['MP4', 'MKV', 'WEBM', 'GIF'],
    icon: Film,
    gradient: 'from-purple-500/20 to-pink-500/20'
  },
  {
    id: 'audio',
    title: 'Audio Studio',
    category: 'Audio',
    description: 'Convert MP3, WAV, FLAC, extract audio from videos, adjust bitrate and normalize.',
    formats: ['MP3', 'WAV', 'FLAC', 'AAC'],
    icon: Music,
    gradient: 'from-amber-500/20 to-yellow-500/20'
  },
  {
    id: 'archives',
    title: 'Archive Studio',
    category: 'Archives',
    description: 'Create and extract ZIP, TAR, 7Z, GZ with password protection and bomb defense.',
    formats: ['ZIP', '7Z', 'TAR', 'GZ'],
    icon: Archive,
    gradient: 'from-indigo-500/20 to-violet-500/20'
  },
  {
    id: 'developer-tools',
    title: 'Developer Studio',
    category: 'Developer',
    description: 'JSON, XML, YAML, CSV converters, Base64, SHA-256 hash, and code syntax PDF.',
    formats: ['JSON', 'XML', 'YAML', 'CSV'],
    icon: Code2,
    gradient: 'from-sky-500/20 to-blue-500/20'
  },
  {
    id: 'ocr-studio',
    title: 'OCR Studio',
    category: 'OCR',
    description: 'Extract text from scanned documents, receipts and images to Word, TXT or PDF.',
    formats: ['Scan to TXT', 'Scan to DOCX'],
    icon: ScanText,
    gradient: 'from-fuchsia-500/20 to-rose-500/20'
  },
  {
    id: 'student-studio',
    title: 'Student Studio',
    category: 'Productivity',
    description: 'Merge multi-format study materials, generate notes, and optimize prints.',
    formats: ['Study Packs', 'Print Optim'],
    icon: GraduationCap,
    gradient: 'from-brand-500/20 to-indigo-500/20',
    badge: 'Pro'
  },
  {
    id: 'security',
    title: 'Security & Privacy',
    category: 'Security',
    description: 'AES-256 file encryption, PDF redaction, EXIF stripping, and checksums.',
    formats: ['AES-256', 'Redact', 'EXIF Wipe'],
    icon: ShieldCheck,
    gradient: 'from-emerald-600/20 to-green-500/20'
  },
  {
    id: 'automation',
    title: 'Automation Studio',
    category: 'Automation',
    description: 'Visual multi-step file processing pipelines and automatic folder monitoring.',
    formats: ['Pipelines', 'Folder Watcher'],
    icon: Workflow,
    gradient: 'from-orange-500/20 to-amber-500/20'
  },
  {
    id: 'ai-studio',
    title: 'Offline AI Studio',
    category: 'AI / ML',
    description: 'Chat with documents, local RAG question answering, and notes summarization.',
    formats: ['Chat with PDF', 'Summarize'],
    icon: Sparkles,
    gradient: 'from-pink-500/20 to-indigo-500/20',
    badge: 'Offline'
  }
];

export const ToolGrid: React.FC<ToolGridProps> = ({ onSelectStudio, searchFilter = '' }) => {
  const filtered = TOOLS.filter((t) => {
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
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">Specialized Studios & Tools</h3>
        <span className="text-xs text-slate-400">{filtered.length} studios available</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.id}
              onClick={() => onSelectStudio(tool.id)}
              className="group relative p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-lg"
            >
              <div className="flex items-start justify-between">
                <div
                  className={`w-10 h-10 rounded-lg bg-gradient-to-br ${tool.gradient} flex items-center justify-center text-white mb-3`}
                >
                  <Icon className="w-5 h-5 text-slate-200 group-hover:text-white transition-colors" />
                </div>
                {tool.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 font-semibold">
                    {tool.badge}
                  </span>
                )}
              </div>

              <h4 className="text-xs font-semibold text-white group-hover:text-brand-400 transition-colors">
                {tool.title}
              </h4>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{tool.description}</p>

              <div className="flex flex-wrap gap-1 mt-3">
                {tool.formats.map((fmt) => (
                  <span
                    key={fmt}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800 font-mono"
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
