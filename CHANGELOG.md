# Changelog

All notable changes to FileForge will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0-alpha.1] - 2026-12-10 (Cross-Platform Expansion Foundation)

### Added
- **Cross-Platform Python Resolution (`engines/base.ts`):** Added `getPythonExecutable()` resolving `python` on Windows and `python3` (with `python` fallback) on macOS and Linux.
- **Cross-Platform Packaging & CI (`electron-builder.json`, `.github/workflows/build-cross-platform.yml`):** Added `mac` (`dmg`, `zip` for `arm64`/`x64`) and `linux` (`AppImage`, `deb` for `x64`) configurations plus GitHub Actions matrix workflow (`windows-latest`, `macos-latest`, `ubuntu-latest`).
- **Verification Scope Notice:** Windows x64 runtime, packaging, and 71 Vitest tests are verified locally; macOS and Linux runtime testing has not yet executed on target OS runners.

## [1.0.0] - 2026-12-10 (Official Public Release)

### Released
- **Production Stable Milestone:** All core offline engines (Document, PDF, Image, AI Image Enhancer, Audio/Video FFmpeg, Archive, Developer, Security & Smart File Manager, Automation & Watcher, Offline OCR & AI Studio, Performance Modes & Plugin SDK) verified end-to-end with 70/70 Vitest suites and 10/10 functional tests passing.
- **Privacy & Device History Isolation:** Zero repo-local runtime data; SQLite persistence isolated in `app.getPath('userData')` with upgrade preservation verified.
- **Documentation & Packaging:** Complete user, install, architecture, troubleshooting, benchmark, license, and security documentation alongside verified Windows x64 NSIS Setup and Portable executables.

## [0.9.0] - 2026-12-10 (Release Candidate)

### Added & Improved
- **Accessibility, Keyboard Navigation & Collapsible UI (`App.tsx`, `Sidebar.tsx`, `Header.tsx`, `SettingsView.tsx`, `globals.css`):**
  - Added WCAG AA high-contrast `*:focus-visible` outlines, semantic navigation landmarks (`nav[aria-label]`), `aria-current="page"`, screen-reader `role="status" aria-live="polite"` notifications, `Skip to main content` link, and `role="switch"`/`aria-checked` attributes.
  - Added collapsible icon-rail sidebar toggle (`aria-expanded`) and complete persisted Light Mode (primary) / Dark Mode theme switching cleanly in `SettingsView` and `globals.css`.
- **Complete Production Documentation & Security Review:**
  - Created `USER_MANUAL.md`, `INSTALL.md`, and `THIRD_PARTY_LICENSES.md`.
  - Audited production dependencies via `npm audit --omit=dev` (0 runtime vulnerabilities).

## [0.8.0] - 2026-12-10

### Added & Fixed
- **Windows Packaging, Installer Wizard & Portable Build (`electron-builder.json`, `engines/base.ts`, `.github/workflows/build-windows.yml`):**
  - Updated `electron-builder.json` to bundle `node_modules/sql.js` cleanly, pack all Python/PowerShell engine workers into `extraResources/engines`, resolve packaged workers via `process.resourcesPath` in `engines/base.ts`, configure non-destructive NSIS installation/upgrade (`deleteAppDataOnUninstall: false`, preserving local `userData/fileforge.sqlite` history), and produce distinct NSIS (`FileForge-Setup-<version>-x64.exe`) and Portable (`FileForge-Portable-<version>-x64.exe`) artifacts.
- **Diagnostics, Version Display, Update Check & Bug Reporting (`src/main/diagnostics/index.ts`, `AboutView.tsx`, `Sidebar.tsx`, `StatusBar.tsx`):**
  - Replaced hardcoded `v0.4.0` labels with live `appVersion` across `Sidebar`, `StatusBar`, and `AboutView`.
  - Added privacy-safe Local Diagnostic Report generator & exporter, optional offline-safe GitHub Releases update checker, and GitHub issue bug-reporting instructions.
- **Beta Verification Suite (`tests/unit/chaosAndBeta.test.ts`):** Added chaos tests (0-byte, corrupt images/PDFs/archives/encrypted payloads), Unicode filename stress tests, 15 MB large-file stress archiving, diagnostic PII check, and upgrade history preservation check.

## [0.7.0] - 2026-12-10

### Added & Fixed
- **Performance Modes, Bounded Worker Pool & Hardware Probe (`src/main/performance/pool.ts`, `SettingsView.tsx`):**
  - Added selectable **Low Resource**, **Balanced**, and **High Performance** resource modes adjusting worker pool concurrency, preview resolution limits (`640px` / `1280px` / `2048px`), tile sizes (`384px` / `512px` / `768px`), and GPU/CPU fallback detection.
  - Built bounded async `TaskWorkerPool` with atomic slot reservation (preventing concurrent spike over-admission) and `AbortSignal` queue cancellation, plus O(1)-memory `hashFileChunkedStream` (`1 MB` / `256 KB` streaming).
- **Plugin SDK & Extension Loader (`engines/sdk.ts`, `PLUGIN_SDK.md`):**
  - Published `BasePluginEngine` helper and secure external manifest loader (`userData/plugins/*.json` with path-traversal protection and safe malformed-manifest isolation).
- **Measured Benchmarks (`tests/benchmark_v070.py`, `BENCHMARKS.md`) & Tests (`tests/unit/performanceAndPlugins.test.ts`):** Recorded real local benchmarks across startup RSS, 25 MB chunked SHA-256, 500-line TXT->PDF, 2000×2000 tiled enhance, 10 MB AES-256-GCM, and 4-worker parallel batch conversion.

## [0.6.0] - 2026-12-10

### Added
- **Offline OCR Studio (`engines/ai/ocrWorker.py`, `engines/ai/win_ocr.ps1`, `OCRStudioView.tsx`):**
  - Multi-backend offline OCR pipeline (Tesseract-OCR when installed, cached EasyOCR weights when present, and built-in Windows Native `Windows.Media.Ocr.OcrEngine` offline zero-download fallback).
  - Image & multi-page scanned PDF text extraction with confidence scores, clipboard copy, `.txt`/`.docx` export, and invisible text-layer Searchable PDF generation via PyMuPDF (`render_mode=3`).
- **Offline AI Document Assistant (`engines/ai/docAssistantWorker.py`, `OfflineAIStudioView.tsx`):**
  - Persistent local BM25 indexing & retrieval cached in `userData/ai_index/`, supporting Q&A with `[Page N]` source references, document summarization, key points extraction, structured study notes, practice Q&A generation, keyword search, optional local GGUF LLM enhancement, and explicit verification disclaimers.
- **Offline Whisper Audio/Video Transcription (`engines/ai/transcribeWorker.py`, `engines/ai/index.ts`, `OfflineAIStudioView.tsx`):**
  - Runs cached local `openai-whisper` models (`base.pt`) paired with bundled static `imageio-ffmpeg` audio extraction to transcribe audio and video offline into `.srt`, `.vtt`, and timestamped `.txt` subtitles with automatic SQLite history logging.
- **Tests (`tests/unit/offlineAIAndOcr.test.ts`):** Added real-execution tests covering OCR TXT/DOCX extraction, searchable PDF generation, BM25 Document Assistant actions & citations, and Whisper WAV/MP4 -> SRT/VTT offline transcription.

## [0.5.0] - 2026-12-10

### Added & Fixed
- **Visual Drag-and-Drop Workflow Builder (`src/renderer/src/components/studios/AutomationView.tsx`):** Reorderable pipeline steps (drag handles + accessible up/down controls), inline step options, reusable SQLite workflow persistence, 3 built-in presets (`Images -> Compressed PDF -> Rename`, `Auto Image WebP Optimizer`, `Audio Normalize -> MP3 -> Organize`), and workflow JSON export/import.
- **Scoped Folder Watcher, Task Queue & Local Scheduler (`src/main/automation/manager.ts`, `src/main/db/index.ts`, `src/main/ipc/index.ts`):** Explicit user-configured folder monitoring (`fs.watch` with 650ms batch debounce), infinite-loop prevention (generated-output tracking, output-directory isolation, signature tracking, `.tmp`/`.ffenc`/hidden filtering), background task queue with progress/cancel/retry, interval-based local scheduler, desktop completion notifications, and automatic SQLite history logging.
- **System Tray & Global Keyboard Shortcuts (`src/main/index.ts`, `src/renderer/src/App.tsx`, `SettingsView.tsx`):** Electron `Tray` with quick show/pause-watchers/quit actions, persisted `minimizeToTray` and `desktopNotificationsEnabled` settings, plus global keyboard shortcuts (`Ctrl+O`, `Ctrl+H`, `Ctrl+Shift+A`, `Ctrl+Shift+S`, `Ctrl+,`, `Ctrl+1..5`, `Ctrl+/` cheatsheet modal).
- **PDF Compression Compatibility Fix (`engines/pdf/pdfWorker.py`):** Removed deprecated `linear=True` flag removed in PyMuPDF 1.27+ (`code=4: Linearisation is no longer supported`) so `compress_pdf` succeeds cleanly across all profiles.
- **Tests (`tests/unit/automation.test.ts`):** Added real-engine pipeline execution (`Images -> PDF -> Compress -> Rename` + SQLite history logging), SQLite workflow CRUD/preset verification, loop-prevention checks, and interval scheduler tests.

## [0.4.0] - 2026-12-10

### Added
- **Security & Privacy Engine (`engines/security/securityWorker.py`, `engines/security/index.ts`, `SecurityStudioView.tsx`):**
  - Authenticated AES-256-GCM encryption & decryption (`.ffenc`) with PBKDF2-HMAC-SHA256 (310,000 iterations) and tampered-ciphertext rejection.
  - Permanent PDF redaction (PyMuPDF `add_redact_annot` + `apply_redactions`, stripping underlying text streams & images for keywords, emails, phones, SSNs, and bounding rects) and permanent image redaction (solid/pixelate + EXIF removal).
  - EXIF & Document metadata scrubbing (JPG, PNG, WEBP, TIFF, BMP, PDF, DOCX, XLSX) and SHA-256 file integrity comparison.
- **Smart File Manager (`engines/filemanager/fileManagerWorker.py`, `src/main/filemanager/index.ts`, `SmartFileManagerView.tsx`):**
  - Exact duplicate file finder (SHA-256), perceptual duplicate image finder (64-bit dHash), storage analyzer, bulk file renamer with dry-run preview, folder organizer (`by_type` / `by_date`), and explicit confirmation-gated deletion.
- **Tests (`tests/unit/securityAndFileManager.test.ts`):** Added end-to-end tests for AES-256-GCM encryption/tamper checks, permanent PDF & image redaction, metadata scrubbing, duplicate & perceptual image detection, storage analysis, bulk rename, folder organization, and deletion confirmation.

## [0.3.4] - 2026-12-10

### Added
- **Offline Image Enhancement Engine (`engines/enhance/enhanceWorker.py`, `engines/enhance/index.ts`):** Local OpenCV + NumPy + Pillow processing supporting 14 tonal/color/sharpness/denoise/deblur controls, 2x & 4x super-resolution (Lanczos+EdgeSR + optional ONNX models), low-light/JPEG-deblock/photo restoration, background removal (transparent PNG & color replacement), and overlapping tile-based processing for large images.
- **Image Enhancement Workspace (`src/renderer/src/components/studios/ImageEnhancerView.tsx`):** Live preview, draggable before/after slider, side-by-side comparison, zoom/fit controls, 6 presets, auto enhance, undo/redo/reset, resolution & estimated output size, quality/format selection, Save As, and batch enhancement.
- **Offline AI Model Manager (`src/main/models/manager.ts`):** Truthful local ONNX model status tracking in `userData/models/enhance/`, SHA-256 verification, local `.onnx` import, optional download, delete, storage usage, and CPU/CUDA/OpenCL hardware detection.
- **Tests (`tests/unit/imageEnhancer.test.ts`):** Added 4 real-image & model manager test suites covering basic/AI enhancement, 2x upscaling, RGBA transparency, tiled large-image processing, and ONNX model import/delete.

## [0.3.3] - 2026-12-10

### Fixed & Added
- **Shared Engine Infrastructure (`engines/base.ts`):** Added `resolveOutputPath` (custom destination, custom filenames, non-destructive duplicate auto-renaming), `runPythonWorker` (real `AbortSignal` tree cancellation), and `probePythonModules` (live Python + library dependency checking).
- **Document Studio (`engines/documents/`):** Added `txt -> docx`, `docx -> txt`, `markdown -> docx`, `html -> pdf`, `pptx -> pdf`, and `csv <-> xlsx`; upgraded `docx -> pdf`, `txt -> pdf`, `markdown -> pdf`, and `excel -> pdf` to PyMuPDF `Story` HTML/CSS layout with proper word wrapping and fidelity disclosure.
- **PDF Studio (`engines/pdf/`, `PDFStudioView.tsx`):** Fixed multi-file `merge` and `xlsx/csv -> pdf` routing; implemented `every_n`, `custom_ranges`, `extract_pages`, `delete_pages`, `rearrange`, `duplicate_pages`, `extract_text`, `edit_metadata`, AES-256 `protect`/`unlock`, real watermark opacity, grayscale 2-Up/4-Up print optimization, page validation, and page thumbnail previews.
- **Image Studio (`engines/images/`):** Added SVG rasterization, TIFF/GIF support, resize with aspect ratio lock, crop, rotate, flip, EXIF/metadata removal, multi-image PDF compilation, and DPI-configurable PDF rendering.
- **Media Studio (`engines/media/`):** Added live FFmpeg progress streaming, trim (`startTime`/`endTime`), resolution scaling, audio/video bitrate control, thumbnail extraction, loudness normalization, A/V merge, and meaningful codec/stream error messages.
- **Archive Studio (`engines/archives/`):** Fixed `.gz` creation/extraction and `.tar.gz`; added archive entry preview, selective extraction, compression levels (0–9), `os.path.commonpath` traversal defense, symlink blocking, and zip-bomb ratio/size defenses.
- **Developer Studio (`engines/developer/`, `DeveloperStudioView.tsx`):** Fixed `yaml <-> xml` routing, switched XML parsing to `defusedxml`, added inline JSON/XML/YAML formatters & validators, Base64/URL encode/decode, wrapped Code-to-PDF, and SHA-256/SHA-512/MD5 checksum verification.
- **Batch Processing & UI (`BatchProcessingView.tsx`, `UniversalConverterView.tsx`, `GenericStudioView.tsx`, `Header.tsx`):** Connected all studio parameters/toggles, added dedicated Batch Queue with pause/resume/cancel/retry, output destination pickers, and open-output/open-folder actions.
- **Tests & Docs (`tests/unit/engineStability.test.ts`):** Added 7 comprehensive real-file offline engine stability suites (49/49 Vitest tests passing); added `CONTRIBUTING.md`, `LICENSE`, `OFFLINE_FEATURES.md`, `TESTING.md`, `SYSTEM_REQUIREMENTS.md`, `TROUBLESHOOTING.md`.

## [0.3.2] - 2026-12-10

### Added & Fixed
- **Extended SQLite History Schema (`src/main/db/index.ts`):** Added automatic schema migration for `operationName`, `startedAt`, `completedAt`, `storageSavedBytes`, `settingsJson`, `appVersion`, `errorMessage`, and `cancelled` status without losing existing records.
- **Complete History Management IPC (`src/main/ipc/index.ts`, `src/preload/index.ts`):** Added `getHistory` (query/filter/sort), `getHistoryStats`, `deleteHistoryRecord`, `deleteHistoryRecords`, `exportHistory` (CSV/JSON), `backupHistory`, `restoreHistory` (deduplicating), `openFile`, `getSettings`, and `updateSettings`.
- **Full History Page (`src/renderer/src/components/history/HistoryView.tsx`):** Search by filename/operation, date/format/status filters, sorting, operation details modal, open converted file, open folder, repeat/retry operation, single/bulk/clear delete, CSV/JSON export, manual backup/restore, retention period, and tracking toggle.
- **Real Dashboard Analytics (`src/renderer/src/components/dashboard/Overview.tsx`):** Live SQLite totals (success, failed, cancelled, storage saved, files converted/enhanced), daily/weekly/monthly counts, 7-day bar breakdown, and frequently used tools.
- **Persistent Settings & Navigation (`SettingsView.tsx`, `Sidebar.tsx`):** Persisted settings across tabs (`General`, `Storage`, `Privacy & Security`, etc.) in SQLite and added `Activity History` to the sidebar.
- **Tests (`tests/unit/historyTracking.test.ts`):** Added 5 test suites covering metadata, filtering/sorting, stats, non-destructive deletion, CSV/JSON export/restore, retention/tracking disable, and legacy schema upgrade (42/42 passing).

## [0.3.1] - 2026-12-10

### Fixed & Changed
- **Device Data & Privacy Isolation (`src/main/storage/paths.ts`, `src/main/db/index.ts`):** Centralized all persistent storage (`fileforge.sqlite`, logs, backups, models) in Electron's `app.getPath('userData')` and temporary files in `os.tmpdir()/fileforge-temp`, strictly outside the Git repository.
- **Runtime Log Isolation (`src/main/index.ts`):** Redirected `crash.log`, `rejection.log`, `fail_load.log`, and `renderer.log` to `userData/logs/` and added temp cleanup on exit.
- **Atomic Persistence & Safe Legacy Migration:** Added atomic `.tmp` + rename writes for SQLite exports and idempotent, deduplicated migration from any legacy repo-local database paths.
- **Hardcoded Personal Data Cleanup (`Overview.tsx`, `UniversalConverterView.tsx`, `SettingsView.tsx`):** Removed hardcoded sample filenames and static Windows user paths; wired dashboard recent activity and stats to live SQLite queries.
- **Git Exclusion Hardening (`.gitignore`, `PRIVACY.md`):** Expanded `.gitignore` for SQLite WAL/SHM files, local backups, logs, caches, outputs, AI model weights, and secrets; added `PRIVACY.md`.
- **Tests (`tests/unit/privacyAndStorage.test.ts`):** Added cross-device SQLite isolation, legacy deduplicating migration, and repo-external path verification tests (37/37 unit tests passing).

## [0.3.0] - 2026-11-28

### Added
- **Media Studio Engine:** Integrated offline FFmpeg engine supporting audio transcoding (MP3, WAV, FLAC, AAC, OGG), volume adjustment/normalization, video format conversions (MP4, MKV, AVI, WEBM), video compression, animated GIF creation, and audio track extraction.
- **Archive Studio Engine:** Safe archive creation and extraction for ZIP and TAR/GZ containers with built-in defenses against path traversal (`../`) and decompression zip bombs.
- **Developer Studio Engine:** Bidirectional transformations for JSON <-> YAML, JSON <-> XML, and JSON <-> CSV, automated source code to syntax-annotated PDF generation, and SHA-256/MD5/SHA-512 cryptographic checksum reporting.
- **Testing Expansion:** 33 passing unit tests and 10 end-to-end automated functional conversion tests.

## [0.2.0] - 2026-11-28

### Added
- **PDF Studio Engine:** Dedicated offline manipulation engine implementing PDF Merge, Split (page-by-page or ranges), Deflation Compression, Rotation (90°/180°/270°), Page Numbering, and Opacity-Controlled Watermarking.
- **Embedded Media Extraction:** Extract raster images and detect tabular data directly from PDFs to CSV or XLSX format via PyMuPDF table analysis and openpyxl.
- **Student Study Pack Print Optimizer:** Automatic 2-up and 4-up sheet layout synthesis for compact, paper-saving offline study and exam preparation.
- **Markdown & Spreadsheet to PDF:** Formatted parsing of Markdown files and tabular Excel/CSV sheets into paginated PDF documents.
- **Testing Expansion:** 22 passing unit tests and 10 end-to-end automated functional conversion tests.

## [0.1.0] - 2026-11-28

### Added
- **Document Studio Engine:** Full offline document transformations supporting PDF to DOCX, DOCX to PDF, TXT to PDF, and PDF to TXT powered by PyMuPDF and python-docx.
- **Image Studio Engine:** High-performance offline image processing supporting JPG to PNG, PNG to JPG, WEBP bidirectional, BMP, ICO, Images to PDF, and multi-page PDF to PNG/JPG image rendering.
- **SQLite History Logging:** Seamless logging of executed conversions, durations, input/output file sizes, and status with one-click output directory explorer opening.
- **History View:** Interactive conversion history dashboard with filters, metrics, and instant folder navigation.
- **Test Matrix Expansion:** Added unit test suites for document and image engines, alongside automated end-to-end functional conversion verification (18 unit tests + 7 functional conversion tests).

## [0.0.1] - 2026-11-28

### Added
- **Project Foundation:** Initial desktop application architecture built on Electron, Vite, React 18, TypeScript, and Tailwind CSS.
- **Secure IPC Layer:** Implemented context isolation, disabled Node integration in the renderer, and exposed a strictly typed `window.fileForge` bridge.
- **UI Dashboard:** Created modern 19-module responsive navigation sidebar, quick-action tiles, recent conversions pane, system resource indicators, and theme toggling (light/dark mode).
- **Universal Drag-and-Drop:** Universal file drop zone supporting multi-file selection, MIME-type and extension detection, and file metadata display.
- **Engine Architecture:** Established `IConversionEngine` interface and `EngineRegistry` to decouple conversion logic across all 15 studios.
- **Local Database:** Initialized SQLite data layer schema for persistent conversion logs, user presets, and application settings without cloud dependencies.
- **Documentation Suite:** Comprehensive `ARCHITECTURE.md`, `DECISIONS.md`, `ROADMAP.md`, `PROJECT_STATUS.md`, `TEST_REPORT.md`, `BUG_TRACKER.md`, and `SUPPORTED_FORMATS.md`.
- **CI/CD Workflows:** Automated GitHub Actions workflows for continuous integration, multi-node testing, and Windows builds.
- **Automated Tests:** Unit and integration test suite using Vitest verifying IPC security boundaries, engine registration, and file formatting utilities.
