import React, { useState } from 'react';
import { DevUtilityResult, FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { Code2, CheckCircle2, XCircle, UploadCloud, ShieldCheck, Copy, Check } from 'lucide-react';

interface DeveloperStudioViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onRunConversion: (file: FileItem, targetFormat: string) => Promise<string | null>;
}

export const DeveloperStudioView: React.FC<DeveloperStudioViewProps> = ({
  files,
  onSelectFiles,
  onRunConversion
}) => {
  const [tab, setTab] = useState<'inline' | 'files' | 'checksum'>('inline');
  const [inlineAction, setInlineAction] = useState('format_json');
  const [inputText, setInputText] = useState('{"name":"FileForge","offline":true}');
  const [outputText, setOutputText] = useState('');
  const [inlineStatus, setInlineStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // File conversion tab
  const [fileTargetFmt, setFileTargetFmt] = useState('yaml');

  // Checksum verify tab
  const [expectedHash, setExpectedHash] = useState('');
  const [hashResult, setHashResult] = useState<DevUtilityResult | null>(null);

  const runInline = async () => {
    if (!window.fileForge?.runDevUtility) return;
    const res = await window.fileForge.runDevUtility(inlineAction, inputText);
    if (res.success) {
      setOutputText(res.output || '');
      setInlineStatus({ ok: true, msg: 'Valid / Transformed successfully' });
    } else {
      setInlineStatus({ ok: false, msg: res.error || 'Invalid input' });
    }
  };

  const runChecksumVerify = async () => {
    if (!files[0] || !window.fileForge?.runDevUtility) return;
    const res = await window.fileForge.runDevUtility('verify_checksum', files[0].path, expectedHash);
    setHashResult(res);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Code2 className="w-3 h-3" />
            <span>Developer Utilities</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Developer Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            JSON/XML/YAML formatters & validators, Base64/URL encoders, file converters, code syntax PDF, and SHA-256/SHA-512 verification.
          </p>
        </div>

        <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
          {[
            { id: 'inline' as const, label: 'Format / Encode' },
            { id: 'files' as const, label: 'File Convert & Code PDF' },
            { id: 'checksum' as const, label: 'Checksums & Verify' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === t.id ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'inline' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={inlineAction}
              onChange={(e) => setInlineAction(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800"
            >
              <option value="format_json">JSON Formatter & Validator</option>
              <option value="validate_json">JSON Validator Only</option>
              <option value="format_xml">XML Formatter & Validator</option>
              <option value="validate_xml">XML Validator Only</option>
              <option value="format_yaml">YAML Formatter & Validator</option>
              <option value="validate_yaml">YAML Validator Only</option>
              <option value="base64_encode">Base64 Encode</option>
              <option value="base64_decode">Base64 Decode</option>
              <option value="url_encode">URL Encode</option>
              <option value="url_decode">URL Decode</option>
            </select>

            <button
              type="button"
              onClick={runInline}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
            >
              Run Utility
            </button>

            {inlineStatus && (
              <span className={`inline-flex items-center space-x-1 text-xs font-semibold ${inlineStatus.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                {inlineStatus.ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{inlineStatus.msg}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Input</label>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                rows={12}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-2xl p-3 focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">Output</label>
                {outputText && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(outputText);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="flex items-center space-x-1 text-xs text-indigo-600 font-semibold cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
              <textarea
                readOnly
                value={outputText}
                rows={12}
                className="w-full font-mono text-xs bg-slate-50 border border-slate-200 rounded-2xl p-3"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'files' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSelectFiles}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{files[0] ? files[0].name : 'Select Code / Data File'}</span>
            </button>

            <div className="flex items-center space-x-2">
              <select
                value={fileTargetFmt}
                onChange={(e) => setFileTargetFmt(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <option value="yaml">YAML</option>
                <option value="json">JSON</option>
                <option value="xml">XML</option>
                <option value="csv">CSV</option>
                <option value="pdf">Syntax-Formatted Code PDF</option>
                <option value="checksum">Checksum Report (.json)</option>
              </select>
              <button
                type="button"
                disabled={!files[0]}
                onClick={() => files[0] && onRunConversion(files[0], fileTargetFmt)}
                className="px-5 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Convert File
              </button>
            </div>
          </div>
          {files[0] && (
            <p className="text-xs text-slate-500 font-mono">
              Selected: {files[0].path} ({formatFileSize(files[0].size)})
            </p>
          )}
        </div>
      )}

      {tab === 'checksum' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSelectFiles}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
            >
              {files[0] ? files[0].name : 'Choose File to Hash / Verify'}
            </button>
            <input
              type="text"
              value={expectedHash}
              onChange={(e) => setExpectedHash(e.target.value)}
              placeholder="Optional expected SHA-256 / SHA-512 / MD5 hash to verify..."
              className="flex-1 min-w-[240px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono"
            />
            <button
              type="button"
              disabled={!files[0]}
              onClick={runChecksumVerify}
              className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Compute & Verify</span>
            </button>
          </div>

          {hashResult?.hashes && (
            <div className="space-y-2 text-xs font-mono bg-slate-50 p-4 rounded-2xl border border-slate-200">
              {expectedHash.trim() && (
                <div className={`font-sans font-bold mb-2 ${hashResult.valid ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {hashResult.valid
                    ? `Checksum MATCHED (${hashResult.matchedAlgorithm})`
                    : 'Checksum MISMATCH — expected hash does not match file'}
                </div>
              )}
              <div><strong>SHA-256:</strong> {hashResult.hashes.sha256}</div>
              <div className="break-all"><strong>SHA-512:</strong> {hashResult.hashes.sha512}</div>
              <div><strong>MD5:</strong> {hashResult.hashes.md5}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
