import React, { useState } from 'react';
import { FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  ScanText,
  UploadCloud,
  FileCheck2,
  Trash2,
  Globe,
  Layers,
  ShieldCheck
} from 'lucide-react';

interface OCRStudioViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onRemoveFile: (id: string) => void;
  onStartOCR: (options: { mode: string; language: string; layout: string }) => void;
}

export const OCRStudioView: React.FC<OCRStudioViewProps> = ({
  files,
  onSelectFiles,
  onRemoveFile,
  onStartOCR
}) => {
  const [ocrMode, setOcrMode] = useState<'Extract Text' | 'Searchable PDF' | 'Image to Document'>('Extract Text');
  const [language, setLanguage] = useState('English (English)');
  const [layout, setLayout] = useState<'auto' | 'single' | 'multi'>('auto');

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Top Banner (matching View 4 in Mockup) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <ScanText className="w-3 h-3" />
            <span>Offline OCR (Text Extraction)</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">OCR Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Extract printed and handwritten text from scanned documents, receipts and images.
          </p>
        </div>

        {/* 3D Graphic Placeholder */}
        <div className="w-16 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-purple-500/20 font-mono font-black text-sm">
          [A=]
        </div>
      </div>

      {/* Main 2-Column Work Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Dropzone / File Queue */}
        <div className="lg:col-span-2 space-y-6">
          <div
            onClick={onSelectFiles}
            className="rounded-3xl border-2 border-dashed border-slate-300 hover:border-purple-400 bg-white p-12 text-center cursor-pointer transition-all shadow-xs"
          >
            <div className="w-14 h-14 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 mx-auto mb-3">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              Drag and drop files here, or <span className="text-purple-600 underline">browse files</span>
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1 leading-relaxed">
              Supports scanned PDFs, images (PNG/JPG/WEBP/TIFF) and documents (DOCX, ODT).
            </p>
            <button
              type="button"
              className="mt-5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-semibold shadow-md shadow-purple-500/20 cursor-pointer"
            >
              + Add Files
            </button>
          </div>

          {/* Files List if added */}
          {files.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
              <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Files Ready for OCR ({files.length})
              </p>
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="flex items-center space-x-3 truncate pr-3">
                    <FileCheck2 className="w-4 h-4 text-purple-600 shrink-0" />
                    <span className="font-semibold text-slate-800 truncate">{file.name}</span>
                    <span className="text-slate-400 font-mono text-[11px] shrink-0">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFile(file.id);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Bottom Features Row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-800">Offline Processing</p>
                <p className="text-[10px] text-slate-400 leading-tight">Your files stay on your device</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-2.5">
              <Globe className="w-4 h-4 text-purple-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-800">100+ Languages</p>
                <p className="text-[10px] text-slate-400 leading-tight">Multilingual support</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center space-x-2.5">
              <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-slate-800">Layout-Aware</p>
                <p className="text-[10px] text-slate-400 leading-tight">Preserves structure and order</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): OCR Settings Panel */}
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">OCR Mode</label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                {(['Extract Text', 'Searchable PDF', 'Image to Document'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setOcrMode(m)}
                    className={`py-1.5 text-[10px] font-bold rounded-lg transition-all truncate px-1 ${
                      ocrMode === m
                        ? 'bg-white text-purple-600 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-purple-400"
              >
                <option value="English (English)">English (English)</option>
                <option value="Spanish (Español)">Spanish (Español)</option>
                <option value="French (Français)">French (Français)</option>
                <option value="German (Deutsch)">German (Deutsch)</option>
                <option value="Hindi (हिन्दी)">Hindi (हिन्दी)</option>
                <option value="Telugu (తెలుగు)">Telugu (తెలుగు)</option>
              </select>
            </div>

            {/* Layout Detection Options */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Layout Detection</label>
              <div className="space-y-2 text-xs">
                <label className="flex items-start space-x-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="layout"
                    checked={layout === 'auto'}
                    onChange={() => setLayout('auto')}
                    className="mt-0.5 text-purple-600 focus:ring-purple-500"
                  />
                  <div>
                    <span className="font-bold text-slate-800">Auto (Recommended)</span>
                    <p className="text-[10px] text-slate-400">Automatically detect text, columns and layout</p>
                  </div>
                </label>

                <label className="flex items-center space-x-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="layout"
                    checked={layout === 'single'}
                    onChange={() => setLayout('single')}
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="font-semibold text-slate-800">Single Column</span>
                </label>

                <label className="flex items-center space-x-2.5 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="radio"
                    name="layout"
                    checked={layout === 'multi'}
                    onChange={() => setLayout('multi')}
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span className="font-semibold text-slate-800">Multi-Column</span>
                </label>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              disabled={files.length === 0}
              onClick={() => onStartOCR({ mode: ocrMode, language, layout })}
              className={`w-full py-3 rounded-xl text-xs font-bold shadow-md transition-all ${
                files.length === 0
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-purple-500/25 cursor-pointer hover:scale-[1.01]'
              }`}
            >
              Extract Text
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
