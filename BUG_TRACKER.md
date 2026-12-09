# FileForge Bug & Issue Tracker

## Active Issues (Discovered in v0.3.0 Audit)

### Privacy, Git & Storage
*(All v0.3.1 privacy & device isolation bugs resolved; see Resolved Issues below.)*

## Active Issues
- **BUG-017 (Low / Navigation):** Sidebar omits `Smart File Manager`, `Smart Presets`, and `About FileForge` (scheduled for upcoming milestones); `OCRStudioView` awaits v0.6.0 Tesseract/EasyOCR backend.

---

## Resolved Issues
- **BUG-016 (v0.3.3):** Connected all studio parameters/toggles across `UniversalConverterView`, `GenericStudioView`, `PDFStudioView`, `DeveloperStudioView`, and `BatchProcessingView`.
- **BUG-013 (v0.3.3):** Implemented real `AbortController` + `taskkill`/SIGKILL worker process cancellation across all engines and IPC.
- **BUG-012 (v0.3.3):** Replaced hardcoded `ready` status in all 6 `checkDependencies()` methods with live `probePythonModules()` checks.
- **BUG-011 (v0.3.3):** Fixed `yaml<->xml` routing in `DeveloperEngine` and switched XML parsing to `defusedxml`.
- **BUG-010 (v0.3.3):** Hardened archive path traversal check with `os.path.commonpath`, segment validation, and TAR symlink blocking.
- **BUG-009 (v0.3.3):** Fixed `.gz` & `.tar.gz` creation/extraction in `ArchiveEngine` and added preview & selective extraction.
- **BUG-008 (v0.3.3):** Fixed multi-file PDF merging via `options.inputPaths` and added full `PDFStudioView` reordering.
- **BUG-007 (v0.3.3):** Fixed `xlsx/csv -> pdf` routing in `PdfEngine` so spreadsheets render cleanly via `excel_to_pdf`.
- **BUG-006 (v0.3.3):** Implemented `txt -> docx`, `docx -> txt`, `markdown -> docx`, `html -> pdf`, `pptx -> pdf`, and `csv <-> xlsx` in `DocumentEngine`.
- **BUG-015 (v0.3.2):** Implemented real tab switching and SQLite settings persistence across `SettingsView.tsx` (`General`, `Storage`, `Privacy & Security`, `Performance`, `Automation`).
- **BUG-014 (v0.3.2):** Replaced static dashboard stats and activity with live SQLite `getHistoryStats()` and `getHistory()` queries.
- **BUG-005 (v0.3.1):** Moved SQLite fallback outside repository, added atomic temp-file + rename persistence, added deduplicating legacy DB migration, and hardened `.gitignore`.
- **BUG-004 (v0.3.1):** Redirected all main/renderer runtime logs to `app.getPath('userData')/logs` and added temp folder cleanup on exit.
- **BUG-003 (v0.3.1):** Removed hardcoded personal filenames and Windows user paths from `Overview.tsx`, `UniversalConverterView.tsx`, and `SettingsView.tsx`.
- **BUG-001:** Addressed C++ compiler dependency on Windows by selecting WebAssembly SQLite (`sql.js`) for zero-compilation desktop execution.
- **BUG-002:** Added initial path sanitization across IPC boundaries.
