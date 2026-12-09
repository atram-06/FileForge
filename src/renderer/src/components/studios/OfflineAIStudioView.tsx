import React, { useEffect, useState } from 'react';
import { FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import {
  Sparkles,
  BookOpen,
  FileAudio,
  UploadCloud,
  Send,
  Copy,
  FolderOpen,
  AlertTriangle,
  Search,
  ListChecks,
  HelpCircle,
  Loader2
} from 'lucide-react';

interface OfflineAIStudioViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onNotify: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const OfflineAIStudioView: React.FC<OfflineAIStudioViewProps> = ({
  files,
  onSelectFiles,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<'assistant' | 'transcribe'>('assistant');

  // Document Assistant state
  const [question, setQuestion] = useState('');
  const [docLoading, setDocLoading] = useState(false);
  const [docResult, setDocResult] = useState<{
    answer?: string;
    citations?: number[];
    excerpts?: Array<{ page: number; text: string }>;
    matches?: Array<{ page: number; snippet: string }>;
    engine?: string;
    disclaimer?: string;
    pageCount?: number;
    chunkCount?: number;
    vocabSize?: number;
    error?: string;
  } | null>(null);

  // Whisper Transcription state
  const [whisperModels, setWhisperModels] = useState<Array<{ name: string; path: string; sizeBytes: number }>>([]);
  const [selectedModel, setSelectedModel] = useState('base');
  const [subFormat, setSubFormat] = useState<'srt' | 'vtt' | 'txt'>('srt');
  const [transLang, setTransLang] = useState('auto');
  const [transLoading, setTransLoading] = useState(false);
  const [transResult, setTransResult] = useState<{
    outputPath?: string;
    modelUsed?: string;
    languageDetected?: string;
    text?: string;
    segments?: Array<{ start: number; end: number; text: string }>;
    formattedOutput?: string;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (window.fileForge?.probeTranscribe) {
      window.fileForge
        .probeTranscribe()
        .then((res) => {
          if (res.models && res.models.length > 0) {
            setWhisperModels(res.models);
            setSelectedModel(res.models[0].name);
          }
        })
        .catch(() => {});
    }
  }, []);

  const targetFile = files[0];

  const handleDocAction = async (
    action: 'index_status' | 'ask' | 'summarize' | 'key_points' | 'study_notes' | 'generate_qa' | 'search'
  ) => {
    if (!targetFile) {
      onNotify('Select a local PDF, DOCX, Markdown, or TXT file first.', 'error');
      return;
    }
    if ((action === 'ask' || action === 'search') && !question.trim()) {
      onNotify('Enter a question or search query first.', 'error');
      return;
    }
    if (!window.fileForge?.runDocAssistant) return;

    setDocLoading(true);
    try {
      const res = await window.fileForge.runDocAssistant({
        action,
        filePath: targetFile.path,
        query: question.trim()
      });
      setDocResult(res);
      if (!res.success && res.error) {
        onNotify(res.error, 'error');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Document Assistant failed', 'error');
    } finally {
      setDocLoading(false);
    }
  };

  const handleTranscribe = async () => {
    if (!targetFile) {
      onNotify('Select an audio or video file first.', 'error');
      return;
    }
    if (!window.fileForge?.runTranscribe) return;
    setTransLoading(true);
    setTransResult(null);
    try {
      const res = await window.fileForge.runTranscribe({
        filePath: targetFile.path,
        format: subFormat,
        modelName: selectedModel,
        language: transLang
      });
      setTransResult(res);
      if (res.success) {
        onNotify(`Transcription complete (${subFormat.toUpperCase()} saved).`, 'success');
      } else {
        onNotify(res.error || 'Transcription failed', 'error');
      }
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Transcription error', 'error');
    } finally {
      setTransLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span>100% Local AI Inference</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Offline AI Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Local Document Q&A, Summarization & Study Notes with page citations, plus offline Whisper Audio/Video Transcription.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'assistant' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Document Assistant
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transcribe')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'transcribe' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <FileAudio className="w-3.5 h-3.5" />
            Audio / Video Transcription
          </button>
        </div>
      </div>

      {/* File Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <UploadCloud className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {targetFile ? targetFile.name : 'No file selected'}
            </p>
            <p className="text-[11px] text-slate-500">
              {targetFile
                ? `${formatFileSize(targetFile.size)} · ${targetFile.extension.toUpperCase()}`
                : activeTab === 'assistant'
                ? 'Choose a PDF, DOCX, MD, or TXT document'
                : 'Choose an Audio (MP3/WAV/M4A/FLAC) or Video (MP4/MKV/WEBM) file'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSelectFiles}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
        >
          Choose Local File
        </button>
      </div>

      {activeTab === 'assistant' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                One-Click Document Actions
              </h2>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={docLoading}
                  onClick={() => void handleDocAction('summarize')}
                  className="p-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-left text-xs font-bold text-indigo-800 flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Summarize Document
                </button>
                <button
                  type="button"
                  disabled={docLoading}
                  onClick={() => void handleDocAction('key_points')}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <ListChecks className="w-4 h-4 text-emerald-600" />
                  Extract Key Points
                </button>
                <button
                  type="button"
                  disabled={docLoading}
                  onClick={() => void handleDocAction('study_notes')}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-sky-600" />
                  Generate Study Notes
                </button>
                <button
                  type="button"
                  disabled={docLoading}
                  onClick={() => void handleDocAction('generate_qa')}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left text-xs font-bold text-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-purple-600" />
                  Generate Practice Q&A
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Offline answers use local BM25 indexing (plus optional local GGUF LLM if installed). Always verify critical claims against the cited <code>[Page N]</code> references.
              </span>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleDocAction('ask');
                  }}
                  placeholder="Ask a question about this document or enter keywords to search..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  disabled={docLoading}
                  onClick={() => void handleDocAction('ask')}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {docLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Ask
                </button>
                <button
                  type="button"
                  disabled={docLoading}
                  onClick={() => void handleDocAction('search')}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  Search
                </button>
              </div>
            </div>

            {docResult && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-800">
                    {docResult.engine || 'Offline Assistant'}
                  </span>
                  <div className="flex items-center gap-2">
                    {docResult.citations && docResult.citations.length > 0 && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                        Sources: Page {docResult.citations.join(', ')}
                      </span>
                    )}
                    {docResult.answer && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(docResult.answer || '');
                          onNotify('Copied output to clipboard.', 'success');
                        }}
                        className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </button>
                    )}
                  </div>
                </div>

                {docResult.error ? (
                  <p className="text-xs text-rose-600">{docResult.error}</p>
                ) : docResult.matches ? (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {docResult.matches.map((m, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                        <span className="font-bold text-indigo-700 mr-2">[Page {m.page}]</span>
                        <span className="text-slate-700">{m.snippet}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap text-xs text-slate-800 font-sans leading-relaxed">
                    {docResult.answer}
                  </pre>
                )}

                {docResult.disclaimer && (
                  <p className="text-[11px] text-amber-700 border-t border-slate-100 pt-2">
                    {docResult.disclaimer}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 h-fit">
            <h2 className="text-sm font-black text-slate-900">Whisper Offline Transcription</h2>
            <p className="text-[11px] text-slate-500">
              {whisperModels.length > 0
                ? `Installed local models: ${whisperModels.map((m) => `${m.name} (${Math.round(m.sizeBytes / 1024 / 1024)} MB)`).join(', ')}`
                : 'No cached Whisper .pt model detected yet.'}
            </p>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Output Format
              </label>
              <select
                value={subFormat}
                onChange={(e) => setSubFormat(e.target.value as 'srt' | 'vtt' | 'txt')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="srt">SubRip Subtitles (.srt)</option>
                <option value="vtt">WebVTT Subtitles (.vtt)</option>
                <option value="txt">Timestamped Text (.txt)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Audio Language
              </label>
              <select
                value={transLang}
                onChange={(e) => setTransLang(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="auto">Auto Detect</option>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </div>

            <button
              type="button"
              disabled={transLoading || !targetFile}
              onClick={() => void handleTranscribe()}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {transLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileAudio className="w-4 h-4" />}
              <span>{transLoading ? 'Transcribing Locally...' : 'Transcribe Audio / Video'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-900">Timestamped Transcript & Subtitles</span>
              <div className="flex items-center gap-2">
                {transResult?.formattedOutput && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(transResult.formattedOutput || '');
                      onNotify('Subtitles copied to clipboard.', 'success');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                )}
                {transResult?.outputPath && (
                  <button
                    type="button"
                    onClick={() => void window.fileForge?.openPathInExplorer(transResult.outputPath!)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-50 text-xs font-semibold text-indigo-700 flex items-center gap-1 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Show File
                  </button>
                )}
              </div>
            </div>

            {transResult?.error ? (
              <p className="text-xs text-rose-600">{transResult.error}</p>
            ) : transResult?.formattedOutput ? (
              <pre className="whitespace-pre-wrap text-xs font-mono bg-slate-50 border border-slate-200 p-4 rounded-xl max-h-[420px] overflow-y-auto text-slate-800">
                {transResult.formattedOutput}
              </pre>
            ) : (
              <div className="py-16 text-center text-xs text-slate-400">
                Select an audio or video file and click Transcribe to generate local SRT, VTT, or timestamped transcripts.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
