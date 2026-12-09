# FileForge Development Roadmap

## Version Overview

### v0.0.1 — Project Foundation (Current)
- [x] Project architecture and persistent documentation suite
- [x] Git repository initialization on `main` branch
- [x] Electron + React + TypeScript + Tailwind CSS application setup
- [x] 19-module responsive dashboard with sidebar navigation
- [x] Context-isolated IPC layer and typed communication bridge
- [x] Universal drag-and-drop file ingestion zone with multi-file support
- [x] Conversion Engine Registry and Base Engine interface definition
- [x] SQLite local database schema and configuration
- [x] Automated test framework (Vitest) and CI workflows
- [ ] Verified v0.0.1 tag and GitHub release

### v0.1.0 — Basic File Converter
- Document conversions: PDF to DOCX, DOCX to PDF, TXT to PDF, PDF to TXT
- Image conversions: JPG to PNG, PNG to JPG, WEBP bidirectional, Images to PDF, PDF to Images
- File format detection via magic byte signatures
- Output directory selector and custom naming templates
- Real-time conversion progress reporting and cancellation
- Local conversion history tracking in SQLite
- Basic file preview generation

### v0.2.0 — PDF & Document Studio
- PDF operations: Merge, Split, Compress (target file size), Rotate, Rearrange, Extract, Delete pages
- PDF security: Watermark injection, page numbering, metadata stripping
- Office conversions: PowerPoint to PDF, Excel to PDF, Markdown to PDF
- Side-by-side comparison and print-ready optimizations
- Student study pack compilation and lecture note splitting

### v0.3.0 — Universal File Converter
- Video tools: Format conversion (MP4, MKV, AVI, WEBM), compression, trimming, audio extraction, GIF creation
- Audio tools: Format conversion (MP3, WAV, FLAC, AAC, OGG), bitrate adjustments, volume normalization
- Archive studio: ZIP, TAR, GZ, 7Z creation and safe extraction (anti-zip bomb protections)
- Developer studio: JSON/XML/YAML/CSV cross-conversion, base64, hash generation, syntax-highlighted code export
- Batch conversion queues with concurrency controls

- [x] **v0.3.0 — Universal File Converter**
- [x] **v0.3.1 — Git, Privacy & Device Data Fix:** Strict separation of source code from device-specific SQLite history, runtime logs, temp directories, and atomic deduplicating DB migration.
- [x] **v0.3.2 — Complete Local History & Activity Tracking:** Full operation metadata, live SQLite dashboard analytics, search/filter/sort, CSV/JSON export, backup/restore, retention & tracking controls.
- [x] **v0.3.3 — Complete Functional Stability Update:** End-to-end repairs and offline verification across Document, PDF, Image, Media, Archive, Developer, and Batch Processing studios with real cancellation and dependency probing.
- [x] **v0.3.4 — Offline Image Enhancement Studio:** Local OpenCV/Pillow enhancement workspace, before/after slider, 2x/4x upscaling, restoration, background removal, tiled processing, and AI Model Manager.

### v0.4.0 — Security & Smart File Manager (Complete)
- [x] File encryption and decryption (AES-256-GCM)
- [x] Permanent PDF & image redaction and metadata/EXIF scrubbing
- [x] File integrity verification & hash comparison
- [x] Duplicate file detector (SHA-256) & perceptual duplicate image finder (dHash)
- [x] Bulk file renamer, folder organizer, and storage analyzer

### v0.5.0 — Automation & Productivity (Complete)
- [x] Visual drag-and-drop workflow builder & reusable SQLite workflow presets/export/import
- [x] Multi-step chained pipelines (Images -> PDF -> Compress -> Rename / Organize / Encrypt)
- [x] Explicitly configured folder monitoring with infinite-loop prevention & local scheduler
- [x] Background task queue, desktop notifications, System Tray integration & minimize-to-tray
- [x] Global keyboard shortcuts (`Ctrl+O`, `Ctrl+H`, `Ctrl+Shift+A`, `Ctrl+1..5`, `Ctrl+/`)

### v0.6.0 — Offline AI & OCR Studio (Complete)
- [x] Offline OCR engine (Windows Native WinRT OCR / Tesseract / EasyOCR) with confidence scores & TXT/DOCX export
- [x] Scanned PDF & image to text-searchable PDF layer generation
- [x] Offline Document Assistant: BM25 local index + optional local GGUF LLM Q&A, summary, key points, study notes, search with `[Page N]` citations
- [x] Offline Whisper audio & video transcription exporting SRT, VTT, and timestamped TXT subtitles

### v0.7.0 — Performance & Advanced Features (Complete)
- [x] Low Resource / Balanced / High Performance modes + configurable worker pool concurrency
- [x] Real GPU/OpenCL detection with safe CPU fallback & tile/preview memory bounds
- [x] O(1)-memory streaming multi-MB hashing (`hashFileChunkedStream`) & bounded `TaskWorkerPool`
- [x] Plugin SDK (`BasePluginEngine`, `engines/sdk.ts`, `PLUGIN_SDK.md`) & manifest isolation
- [x] Real measured performance benchmarks (`BENCHMARKS.md`)

### v0.8.0 — Testing & Public Beta (Complete)
- [x] Chaos testing: zero-byte, corrupted payloads, Unicode filenames, and 15 MB stress files
- [x] Upgrade history preservation & privacy-safe local diagnostic report (`AboutView.tsx`, `diagnostics/index.ts`)
- [x] Windows NSIS installation wizard & Portable x64 build (`electron-builder.json`) with SQLite & worker bundling
- [x] Automated GitHub Actions release artifact upload & optional GitHub Release update check

### v0.9.0 — Production Release Candidate (Complete)
- [x] Accessibility enhancements: focus-visible keyboard rings, skip links, ARIA landmarks, `aria-live` announcements, collapsible sidebar & Light/Dark mode
- [x] Complete documentation suite (`USER_MANUAL.md`, `INSTALL.md`, `THIRD_PARTY_LICENSES.md`)
- [x] Security & dependency license review (`npm audit --omit=dev`: 0 vulnerabilities)

### v1.0.0 — Official Public Release (Complete)
- [x] Production verification across all 18 test suites (70 tests) and 10 functional checks
- [x] Verified Windows x64 NSIS Setup & Portable executables published to GitHub Releases
- [x] Complete documentation, licensing, privacy & security sign-off

### v2.0.0 — Cross-Platform Expansion (`v2.0.0-alpha.1` Foundation Implemented)
- [x] Cross-platform packaging targets (`mac`: DMG/ZIP arm64+x64, `linux`: AppImage/deb x64), `getPythonExecutable()` (`python3`/`python`), and GitHub Actions cross-OS matrix workflow
- [ ] macOS & Linux runtime verification on dedicated macOS / Linux runners (Blocked locally on Windows host)
