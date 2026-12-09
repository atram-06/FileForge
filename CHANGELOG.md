# Changelog

All notable changes to FileForge will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
