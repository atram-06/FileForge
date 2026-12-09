# FileForge Bug & Issue Tracker

## Active Issues (Discovered in v0.3.0 Audit)

### Privacy, Git & Storage
*(All v0.3.1 privacy & device isolation bugs resolved; see Resolved Issues below.)*

### Engines & Functional Bugs
- **BUG-006 (High / DocumentEngine):** `canConvert('txt', 'docx')` returns `true` but `convert()` has no `txt_to_docx` handler and fails.
- **BUG-007 (High / PdfEngine):** `PdfEngine.canConvert('xlsx', 'pdf')` and `canConvert('csv', 'pdf')` return `true`, but `PdfEngine.convert()` defaults to `compress`, attempting to open `.xlsx`/`.csv` with `fitz.open()` and crashing.
- **BUG-008 (High / PdfEngine):** `PdfEngine.convert()` for `merge` passes only `[inputFile.path]` (1 file), making multi-file merge impossible through the engine interface.
- **BUG-009 (High / ArchiveEngine):** `ArchiveEngine.convert()` routes `gz` output to `.zip` format; `7z` is listed as supported but unsupported in `archiveWorker.py`.
- **BUG-010 (High / ArchiveEngine Security):** `safe_extract_archive()` in `archiveWorker.py` uses `target_path.startswith(real_out_dir)` without `os.path.commonpath` or symlink checks.
- **BUG-011 (High / DeveloperEngine):** `canConvert('yaml', 'xml')` and `canConvert('xml', 'yaml')` return `true`, but `convert()` falls through to `json_to_yaml`; `xml.etree.ElementTree` is used instead of `defusedxml`.
- **BUG-012 (Medium / Engines):** All 6 engines' `checkDependencies()` return hardcoded `ready` without checking Python or FFmpeg availability.
- **BUG-013 (High / IPC & Cancellation):** `CANCEL_CONVERSION` IPC handler is a no-op stub (`return true`) and never terminates active worker processes; failed/cancelled operations are not saved to SQLite history.

### UI & Non-Functional Controls
- **BUG-014 (High / Dashboard):** `Overview.tsx` and `UniversalConverterView.tsx` display fabricated static activity rows and fake Quick Stats (`1 In Queue`, `12 Completed`, `0 Failed`) instead of querying SQLite.
- **BUG-015 (High / SettingsView):** `Performance`, `Storage`, `Privacy & Security`, and `Automation` tabs all render the `General Settings` form; settings are not persisted in SQLite.
- **BUG-016 (High / Studio Controls):** `UniversalConverterView.tsx` and `GenericStudioView.tsx` option toggles/tabs (`profile`, `preserveLayout`, `extractImages`, `activeTab`, `mergeOutput`) are disconnected from conversion execution; `OCRStudioView` runs plain `txt` conversion instead of OCR.
- **BUG-017 (Medium / Navigation):** Sidebar omits `History`, `Smart File Manager`, `Smart Presets`, `Batch Processing`, and `About FileForge`; `Header.tsx` notification bell has no click action.

---

## Resolved Issues
- **BUG-005 (v0.3.1):** Moved SQLite fallback outside repository, added atomic temp-file + rename persistence, added deduplicating legacy DB migration, and hardened `.gitignore`.
- **BUG-004 (v0.3.1):** Redirected all main/renderer runtime logs to `app.getPath('userData')/logs` and added temp folder cleanup on exit.
- **BUG-003 (v0.3.1):** Removed hardcoded personal filenames and Windows user paths from `Overview.tsx`, `UniversalConverterView.tsx`, and `SettingsView.tsx`.
- **BUG-001:** Addressed C++ compiler dependency on Windows by selecting WebAssembly SQLite (`sql.js`) for zero-compilation desktop execution.
- **BUG-002:** Added initial path sanitization across IPC boundaries.
