import React, { useState } from 'react';
import { formatFileSize } from '@shared/utils';
import { FolderSearch, Copy, Image as ImageIcon, HardDrive, Edit3, FolderTree, Trash2 } from 'lucide-react';

interface SmartFileManagerViewProps {
  onNotify?: (message: string, type: 'info' | 'success' | 'error') => void;
}

export const SmartFileManagerView: React.FC<SmartFileManagerViewProps> = ({ onNotify }) => {
  const [targetDir, setTargetDir] = useState('');
  const [tab, setTab] = useState<'duplicates' | 'dup-images' | 'storage' | 'rename' | 'organize'>('duplicates');
  const [busy, setBusy] = useState(false);

  // Results state
  const [dupFiles, setDupFiles] = useState<Array<{ hash: string; sizeBytes: number; files: string[] }>>([]);
  const [wastedBytes, setWastedBytes] = useState(0);
  const [dupImages, setDupImages] = useState<Array<{ dhash: string; files: Array<{ path: string; sizeBytes: number }> }>>([]);
  const [selectedToDelete, setSelectedToDelete] = useState<Set<string>>(new Set());

  const [storageInfo, setStorageInfo] = useState<{
    totalFiles: number;
    totalBytes: number;
    categories: Array<{ category: string; count: number; sizeBytes: number }>;
    largestFiles: Array<{ name: string; path: string; sizeBytes: number; category: string }>;
  } | null>(null);

  // Bulk rename state
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [extFilter, setExtFilter] = useState('');
  const [renamePlan, setRenamePlan] = useState<Array<{ oldName: string; newName: string }>>([]);

  // Organize state
  const [orgMode, setOrgMode] = useState<'by_type' | 'by_date'>('by_type');
  const [orgPlan, setOrgPlan] = useState<Array<{ fileName: string; targetFolder: string }>>([]);

  const handleChooseDir = async () => {
    const dir = await window.fileForge?.selectOutputFolder();
    if (dir) setTargetDir(dir);
  };

  const runScanDuplicates = async () => {
    if (!targetDir || !window.fileForge?.findDuplicateFiles) return;
    setBusy(true);
    const res = await window.fileForge.findDuplicateFiles(targetDir);
    setBusy(false);
    if (res.success) {
      setDupFiles(res.groups || []);
      setWastedBytes(res.wastedBytes || 0);
      setSelectedToDelete(new Set());
    } else {
      onNotify?.(res.error || 'Duplicate scan failed', 'error');
    }
  };

  const runScanDupImages = async () => {
    if (!targetDir || !window.fileForge?.findDuplicateImages) return;
    setBusy(true);
    const res = await window.fileForge.findDuplicateImages(targetDir, 5);
    setBusy(false);
    if (res.success) {
      setDupImages(res.groups || []);
      setSelectedToDelete(new Set());
    } else {
      onNotify?.(res.error || 'Image scan failed', 'error');
    }
  };

  const runAnalyzeStorage = async () => {
    if (!targetDir || !window.fileForge?.analyzeStorage) return;
    setBusy(true);
    const res = await window.fileForge.analyzeStorage(targetDir);
    setBusy(false);
    if (res.success) {
      setStorageInfo({
        totalFiles: res.totalFiles || 0,
        totalBytes: res.totalBytes || 0,
        categories: res.categories || [],
        largestFiles: res.largestFiles || []
      });
    } else {
      onNotify?.(res.error || 'Storage analysis failed', 'error');
    }
  };

  const runBulkRename = async (dryRun: boolean) => {
    if (!targetDir || !window.fileForge?.bulkRenameFiles) return;
    if (!dryRun && !window.confirm(`Rename ${renamePlan.length} file(s) in ${targetDir}?`)) return;
    const res = await window.fileForge.bulkRenameFiles(targetDir, {
      prefix,
      suffix,
      find: findText,
      replace: replaceText,
      useRegex,
      extensionFilter: extFilter,
      dryRun
    });
    if (res.success) {
      setRenamePlan(res.plan || []);
      if (!dryRun) {
        onNotify?.(`Renamed ${res.renamedCount} file(s).`, 'success');
      }
    } else {
      onNotify?.(res.error || 'Bulk rename failed', 'error');
    }
  };

  const runOrganize = async (dryRun: boolean) => {
    if (!targetDir || !window.fileForge?.organizeFolder) return;
    if (!dryRun && !window.confirm(`Move ${orgPlan.length} file(s) into organized subfolders inside ${targetDir}?`)) return;
    const res = await window.fileForge.organizeFolder(targetDir, orgMode, dryRun);
    if (res.success) {
      setOrgPlan(res.plan || []);
      if (!dryRun) {
        onNotify?.(`Organized ${res.movedCount} file(s).`, 'success');
      }
    } else {
      onNotify?.(res.error || 'Folder organization failed', 'error');
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedToDelete.size === 0 || !window.fileForge?.deleteFilesConfirmed) return;
    const ok = window.confirm(
      `PERMANENT DELETE CONFIRMATION: Delete ${selectedToDelete.size} selected duplicate file(s) from disk? This cannot be undone.`
    );
    if (!ok) return;
    const res = await window.fileForge.deleteFilesConfirmed(Array.from(selectedToDelete), true);
    onNotify?.(`Deleted ${res.deletedCount} duplicate file(s).`, 'info');
    setSelectedToDelete(new Set());
    if (tab === 'duplicates') await runScanDuplicates();
    if (tab === 'dup-images') await runScanDupImages();
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <FolderSearch className="w-3 h-3" />
            <span>Offline Smart File Manager</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Smart File Manager</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Exact duplicate finder, perceptual duplicate image finder, storage analyzer, bulk renamer, and safe folder organizer.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl text-xs">
          {[
            { id: 'duplicates' as const, label: 'Duplicate Files', icon: Copy },
            { id: 'dup-images' as const, label: 'Duplicate Images', icon: ImageIcon },
            { id: 'storage' as const, label: 'Storage', icon: HardDrive },
            { id: 'rename' as const, label: 'Bulk Rename', icon: Edit3 },
            { id: 'organize' as const, label: 'Organize', icon: FolderTree }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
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

      {/* Folder Picker */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 text-xs">
        <input
          type="text"
          readOnly
          value={targetDir || 'Select a local folder to scan or organize...'}
          className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 font-mono text-slate-600"
        />
        <button
          type="button"
          onClick={handleChooseDir}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer"
        >
          Choose Folder
        </button>
      </div>

      {tab === 'duplicates' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div className="space-x-3">
              <button
                type="button"
                disabled={!targetDir || busy}
                onClick={runScanDuplicates}
                className="px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                {busy ? 'Scanning...' : 'Scan for Exact Duplicates (SHA-256)'}
              </button>
              {dupFiles.length > 0 && (
                <span className="font-semibold text-amber-700">
                  {dupFiles.length} duplicate group(s) • Reclaimable: {formatFileSize(wastedBytes)}
                </span>
              )}
            </div>
            {selectedToDelete.size > 0 && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="flex items-center space-x-1 px-3 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedToDelete.size})</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {dupFiles.map((grp) => (
              <div key={grp.hash} className="p-3 rounded-2xl border border-slate-200 space-y-1.5">
                <div className="font-mono text-[11px] text-slate-400">
                  SHA-256: {grp.hash.slice(0, 16)}... • {formatFileSize(grp.sizeBytes)} each
                </div>
                {grp.files.map((fp, idx) => (
                  <label key={fp} className="flex items-center space-x-2 cursor-pointer font-mono">
                    <input
                      type="checkbox"
                      checked={selectedToDelete.has(fp)}
                      onChange={() =>
                        setSelectedToDelete((prev) => {
                          const next = new Set(prev);
                          if (next.has(fp)) next.delete(fp);
                          else next.add(fp);
                          return next;
                        })
                      }
                    />
                    <span className={idx === 0 ? 'text-emerald-700 font-semibold' : 'text-slate-700'}>
                      {fp} {idx === 0 ? '(Keep)' : ''}
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'dup-images' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={!targetDir || busy}
              onClick={runScanDupImages}
              className="px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer"
            >
              {busy ? 'Scanning...' : 'Find Similar / Duplicate Images (dHash)'}
            </button>
            {selectedToDelete.size > 0 && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="flex items-center space-x-1 px-3 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected ({selectedToDelete.size})</span>
              </button>
            )}
          </div>
          <div className="space-y-3">
            {dupImages.map((grp, gIdx) => (
              <div key={`${grp.dhash}-${gIdx}`} className="p-3 rounded-2xl border border-slate-200 space-y-1.5">
                <div className="font-mono text-[11px] text-slate-400">Perceptual Hash: {grp.dhash}</div>
                {grp.files.map((f) => (
                  <label key={f.path} className="flex items-center space-x-2 cursor-pointer font-mono">
                    <input
                      type="checkbox"
                      checked={selectedToDelete.has(f.path)}
                      onChange={() =>
                        setSelectedToDelete((prev) => {
                          const next = new Set(prev);
                          if (next.has(f.path)) next.delete(f.path);
                          else next.add(f.path);
                          return next;
                        })
                      }
                    />
                    <span>
                      {f.path} ({formatFileSize(f.sizeBytes)})
                    </span>
                  </label>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'storage' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 text-xs">
          <button
            type="button"
            disabled={!targetDir || busy}
            onClick={runAnalyzeStorage}
            className="px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            {busy ? 'Analyzing...' : 'Analyze Folder Storage'}
          </button>

          {storageInfo && (
            <div className="space-y-4">
              <div className="font-bold text-slate-800">
                Total: {storageInfo.totalFiles} files ({formatFileSize(storageInfo.totalBytes)})
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {storageInfo.categories.map((c) => (
                  <div key={c.category} className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <p className="font-bold text-slate-800">{c.category}</p>
                    <p className="text-indigo-600 font-bold">{formatFileSize(c.sizeBytes)}</p>
                    <p className="text-[11px] text-slate-400">{c.count} file(s)</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="font-bold text-slate-700 mb-2">Largest Files</p>
                <div className="divide-y divide-slate-100 font-mono text-[11px]">
                  {storageInfo.largestFiles.map((lf) => (
                    <div key={lf.path} className="py-1.5 flex justify-between">
                      <span className="truncate pr-3">{lf.path}</span>
                      <span className="font-bold text-slate-700 shrink-0">{formatFileSize(lf.sizeBytes)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'rename' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <input placeholder="Prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            <input placeholder="Suffix (e.g. _{n})" value={suffix} onChange={(e) => setSuffix(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            <input placeholder="Find" value={findText} onChange={(e) => setFindText(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            <input placeholder="Replace" value={replaceText} onChange={(e) => setReplaceText(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            <input placeholder="Ext filter (e.g. jpg)" value={extFilter} onChange={(e) => setExtFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
          </div>
          <label className="flex items-center space-x-2 cursor-pointer">
            <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} />
            <span>Use Regular Expression for Find/Replace</span>
          </label>
          <div className="flex space-x-2">
            <button type="button" disabled={!targetDir} onClick={() => runBulkRename(true)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">
              Preview Rename Plan
            </button>
            <button type="button" disabled={!targetDir || renamePlan.length === 0} onClick={() => runBulkRename(false)} className="px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer">
              Apply Rename ({renamePlan.length})
            </button>
          </div>
          {renamePlan.length > 0 && (
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 font-mono text-[11px]">
              {renamePlan.map((p) => (
                <div key={p.oldName} className="py-1.5 flex justify-between">
                  <span className="text-slate-500">{p.oldName}</span>
                  <span className="text-indigo-600 font-bold">&rarr; {p.newName}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'organize' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={orgMode}
              onChange={(e) => setOrgMode(e.target.value as 'by_type' | 'by_date')}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
            >
              <option value="by_type">Organize by File Category (Documents, Images, Audio, Video...)</option>
              <option value="by_date">Organize by Modified Month (YYYY-MM)</option>
            </select>
            <button type="button" disabled={!targetDir} onClick={() => runOrganize(true)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">
              Preview Organization
            </button>
            <button type="button" disabled={!targetDir || orgPlan.length === 0} onClick={() => runOrganize(false)} className="px-4 py-2 rounded-xl bg-indigo-600 disabled:opacity-40 text-white font-bold cursor-pointer">
              Move Files ({orgPlan.length})
            </button>
          </div>
          {orgPlan.length > 0 && (
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 font-mono text-[11px]">
              {orgPlan.map((p) => (
                <div key={p.fileName} className="py-1.5 flex justify-between">
                  <span>{p.fileName}</span>
                  <span className="text-emerald-700 font-bold">&rarr; {p.targetFolder}/</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
