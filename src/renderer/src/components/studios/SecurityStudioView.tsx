import React, { useState } from 'react';
import { FileItem } from '@shared/types';
import { formatFileSize } from '@shared/utils';
import { ShieldCheck, Lock, Unlock, Eraser, EyeOff, UploadCloud, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

interface SecurityStudioViewProps {
  files: FileItem[];
  onSelectFiles: () => void;
  onRunOperation: (file: FileItem, targetFormat: string, options?: Record<string, unknown>) => Promise<string | null>;
  onNotify?: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const SecurityStudioView: React.FC<SecurityStudioViewProps> = ({
  files,
  onSelectFiles,
  onRunOperation,
  onNotify
}) => {
  const [tab, setTab] = useState<'crypto' | 'metadata' | 'redact' | 'integrity'>('crypto');
  const [cryptoMode, setCryptoMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Redaction state
  const [redactKeywords, setRedactKeywords] = useState('');
  const [maskEmails, setMaskEmails] = useState(true);
  const [maskPhones, setMaskPhones] = useState(false);
  const [maskSsn, setMaskSsn] = useState(false);
  const [imgRegion, setImgRegion] = useState({ x: 0.1, y: 0.1, width: 0.4, height: 0.15 });
  const [imgMode, setImgMode] = useState<'solid' | 'pixelate'>('solid');

  // Integrity comparison state
  const [expectedHash, setExpectedHash] = useState('');
  const [compareResult, setCompareResult] = useState<{ match?: boolean; hashA?: string; hashB?: string; error?: string } | null>(null);

  const primary = files[0];

  const handleCrypto = async () => {
    if (!primary) return;
    if (!password) {
      onNotify?.('Please enter a password.', 'error');
      return;
    }
    if (cryptoMode === 'encrypt' && password !== confirmPassword) {
      onNotify?.('Passwords do not match.', 'error');
      return;
    }
    await onRunOperation(primary, cryptoMode, { password });
  };

  const handleScrub = async () => {
    if (!primary) return;
    await onRunOperation(primary, 'scrub-metadata');
  };

  const handleRedact = async () => {
    if (!primary) return;
    const ext = primary.extension.toLowerCase();
    if (ext === 'pdf') {
      const keywords = redactKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      await onRunOperation(primary, 'redact-pdf', {
        keywords,
        maskEmails,
        maskPhones,
        maskSsn
      });
    } else {
      await onRunOperation(primary, 'redact-image', {
        mode: imgMode,
        normalized: true,
        regions: [imgRegion]
      });
    }
  };

  const handleIntegrityCompare = async () => {
    if (!primary || !window.fileForge?.compareFileHashes) return;
    const secondPath = files[1]?.path;
    const res = await window.fileForge.compareFileHashes(primary.path, secondPath, expectedHash);
    setCompareResult(res);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <ShieldCheck className="w-3 h-3" />
            <span>Authenticated Security Vault</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Security & Privacy Studio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            AES-256-GCM encryption, PBKDF2 key derivation, EXIF & document metadata scrubbing, permanent redaction, and integrity checks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
          {[
            { id: 'crypto' as const, label: 'Encrypt / Decrypt', icon: Lock },
            { id: 'metadata' as const, label: 'Metadata Scrub', icon: Eraser },
            { id: 'redact' as const, label: 'Permanent Redact', icon: EyeOff },
            { id: 'integrity' as const, label: 'Integrity Check', icon: ShieldCheck }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  tab === t.id ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected File Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        {primary ? (
          <div>
            <p className="font-bold text-slate-800">{primary.name} ({formatFileSize(primary.size)})</p>
            <p className="text-[11px] text-slate-400 font-mono">{primary.path}</p>
          </div>
        ) : (
          <p className="text-slate-500">Select a local file to encrypt, decrypt, scrub metadata, redact, or verify.</p>
        )}
        <button
          type="button"
          onClick={onSelectFiles}
          className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>{primary ? 'Change / Add File' : 'Select File'}</span>
        </button>
      </div>

      {tab === 'crypto' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 max-w-2xl text-xs">
          <div className="flex space-x-2">
            <button
              type="button"
              onClick={() => setCryptoMode('encrypt')}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl border font-bold cursor-pointer ${
                cryptoMode === 'encrypt' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Encrypt (AES-256-GCM)</span>
            </button>
            <button
              type="button"
              onClick={() => setCryptoMode('decrypt')}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl border font-bold cursor-pointer ${
                cryptoMode === 'decrypt' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Decrypt (.ffenc)</span>
            </button>
          </div>

          <div className="space-y-2">
            <label className="font-bold text-slate-700 block">Password (PBKDF2-HMAC-SHA256)</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter strong password..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
            />
          </div>

          {cryptoMode === 'encrypt' && (
            <div className="space-y-2">
              <label className="font-bold text-slate-700 block">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5"
              />
            </div>
          )}

          <button
            type="button"
            disabled={!primary}
            onClick={handleCrypto}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            {cryptoMode === 'encrypt' ? 'Encrypt File Locally' : 'Decrypt & Verify Integrity'}
          </button>
        </div>
      )}

      {tab === 'metadata' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 max-w-2xl text-xs">
          <h3 className="text-sm font-bold text-slate-900">EXIF & Document Metadata Scrubbing</h3>
          <p className="text-slate-600">
            Creates a clean copy with EXIF/GPS/camera tags stripped (JPG, PNG, WEBP, TIFF, BMP) or author/title/revision properties removed (PDF, DOCX, XLSX).
          </p>
          <button
            type="button"
            disabled={!primary}
            onClick={handleScrub}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            Scrub Metadata Permanently
          </button>
        </div>
      )}

      {tab === 'redact' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 max-w-2xl text-xs">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-start space-x-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Redaction permanently purges targeted text from PDF content streams or overwrites image pixel arrays in the exported copy.
            </span>
          </div>

          {!primary || primary.extension.toLowerCase() === 'pdf' ? (
            <div className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Keywords / Phrases to Purge (comma-separated)</label>
                <input
                  type="text"
                  value={redactKeywords}
                  onChange={(e) => setRedactKeywords(e.target.value)}
                  placeholder="CONFIDENTIAL, John Doe, Account Number"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2"
                />
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={maskEmails} onChange={(e) => setMaskEmails(e.target.checked)} />
                  <span>Auto-redact Email Addresses</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={maskPhones} onChange={(e) => setMaskPhones(e.target.checked)} />
                  <span>Auto-redact Phone Numbers</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={maskSsn} onChange={(e) => setMaskSsn(e.target.checked)} />
                  <span>Auto-redact SSN Patterns (XXX-XX-XXXX)</span>
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Image Masking Mode</label>
                <select
                  value={imgMode}
                  onChange={(e) => setImgMode(e.target.value as 'solid' | 'pixelate')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                >
                  <option value="solid">Permanent Solid Black Overwrite</option>
                  <option value="pixelate">Irreversible Pixelation</option>
                </select>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(['x', 'y', 'width', 'height'] as const).map((field) => (
                  <div key={field}>
                    <label className="text-[10px] uppercase font-bold text-slate-400">{field} (0-1)</label>
                    <input
                      type="number"
                      step={0.05}
                      min={0}
                      max={1}
                      value={imgRegion[field]}
                      onChange={(e) => setImgRegion((r) => ({ ...r, [field]: Number(e.target.value) }))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 font-mono"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!primary}
            onClick={handleRedact}
            className="px-6 py-2.5 rounded-xl bg-rose-600 disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            Apply Permanent Redaction
          </button>
        </div>
      )}

      {tab === 'integrity' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 max-w-2xl text-xs">
          <p className="text-slate-600">
            Select 2 files to compare their SHA-256 hashes, or select 1 file and paste an expected SHA-256 digest below.
          </p>
          <input
            type="text"
            value={expectedHash}
            onChange={(e) => setExpectedHash(e.target.value)}
            placeholder={files[1] ? `Comparing against ${files[1].name}` : 'Paste expected SHA-256 hash...'}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono"
          />
          <button
            type="button"
            disabled={!primary}
            onClick={handleIntegrityCompare}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            Verify File Integrity
          </button>
          {compareResult && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 font-mono">
              <div className={`font-sans font-bold flex items-center space-x-1.5 ${compareResult.match ? 'text-emerald-600' : 'text-rose-600'}`}>
                {compareResult.match ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                <span>{compareResult.match ? 'Integrity Verified — Hashes Match' : 'Mismatch — Files Differ'}</span>
              </div>
              {compareResult.hashA && <div className="break-all">File 1: {compareResult.hashA}</div>}
              {compareResult.hashB && <div className="break-all">File 2: {compareResult.hashB}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
