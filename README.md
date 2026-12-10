# FileForge

<p align="center">
  <h2 align="center"><strong>Universal Offline File Processing & AI Studio</strong></h2>
  <p align="center"><em>Convert. Edit. Compress. Secure. Automate. All Offline.</em></p>
</p>

<p align="center">
  <a href="https://github.com/atram-06/FileForge/actions/workflows/ci.yml"><img src="https://github.com/atram-06/FileForge/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="https://github.com/atram-06/FileForge/releases"><img src="https://img.shields.io/github/v/release/atram-06/FileForge?color=blue" alt="Latest Release" /></a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6?logo=windows" alt="Platform" />
  <img src="https://img.shields.io/badge/Privacy-100%25%20Offline-emerald" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Telemetry-Zero-brightgreen" alt="Zero Telemetry" />
  <img src="https://img.shields.io/badge/License-MIT-purple.svg" alt="License" />
</p>

---

## 1. Overview

**FileForge** is an open-source, privacy-first desktop application that allows users to convert, edit, compress, organize, secure, and intelligently process files without uploading them to external servers or depending on cloud APIs.

Modern web-based file converters require users to upload sensitive contracts, academic records, photographs, and source code to remote servers. FileForge eliminates this vulnerability by executing 100% of its file transformations, media transcoders, optical character recognition (OCR), and artificial intelligence workflows locally on your personal machine.

---

## 2. Core Principles

- **100% Offline Execution:** Zero external network requests during file conversion and processing.
- **Privacy-by-Design:** No user registration, no telemetry, no tracking pixels, and no cloud file retention.
- **No Artificial Paywalls:** No daily conversion limits, no forced watermarks, and no paid API requirements for core features.
- **Zero-Native-Compile Database:** Built-in WebAssembly SQLite (`sql.js`) ensures atomic local settings, presets, and history storage without requiring C++ build tools on Windows.
- **Modular Studio Architecture:** Decoupled conversion engine registry allows independent feature additions across 15 specialized studios.
- **Preserve Originals:** Source files are protected by default; non-destructive operations are enforced.

---

## 3. Application Studios (15 Modules)

| # | Studio Module | Purpose & Core Capabilities |
| :--- | :--- | :--- |
| **01** | **Document Studio** | Bidirectional conversions across PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), TXT, Markdown, and HTML. Font and layout preservation. |
| **02** | **PDF Studio** | Merge, split, compress (target file size), page rotation, rearrangement, watermarking, permanent redaction, and password protection. |
| **03** | **Image Studio** | Batch conversion (PNG, JPG, WEBP, SVG, BMP, ICO), resizing, cropping, EXIF metadata removal, and passport-size photo maker. |
| **04** | **Video Studio** | Offline FFmpeg video compression, format transcode (MP4, MKV, AVI, WEBM), trimming, audio extraction, and animated GIF creation. |
| **05** | **Audio Studio** | Audio transcoding (MP3, WAV, FLAC, AAC, OGG), volume normalization, bitrate adjustment, and audio track extraction. |
| **06** | **Archive Studio** | Safe archive creation and extraction (ZIP, TAR, GZ, 7Z) with zip bomb and path traversal defenses. |
| **07** | **Developer Studio** | JSON, XML, YAML, CSV bidirectional converters, syntax-highlighted code export, Base64 encoder/decoder, and SHA-256 hash generator. |
| **08** | **Offline AI Studio** | Local document Q&A, retrieval-augmented question answering (RAG) with page citations, lecture notes summarization, and study flashcards. |
| **09** | **OCR Studio** | Optical Character Recognition for scanned documents, receipts, and images with export to searchable PDF, TXT, and DOCX. |
| **10** | **Security & Privacy** | AES-256 authenticated file encryption/decryption, PDF redaction, EXIF location scrubbing, and digital signature verification. |
| **11** | **Student Studio** | Academic study material compiler, unit-wise notes splitter, black-and-white print optimization, and assignment upload presets. |
| **12** | **Automation Studio** | Visual drag-and-drop workflow builder, reusable pipeline presets, scoped folder watcher with loop prevention, task queue, local scheduler, tray & keyboard shortcuts. |
| **13** | **Smart File Manager** | Content-based duplicate detector (SHA-256), incorrect extension detector, bulk file renamer, and storage space visualizer. |
| **14** | **Smart Presets** | Instant one-click profiles for college portals, government job exams, passport photos, WhatsApp, and email attachments. |
| **15** | **System Integration** | Windows context menu integration, system tray minimization, keyboard shortcuts, and portable executable support. |

---

## 4. Supported Conversion Matrix

| Input Format | Output Formats | Processing Engine | Availability |
| :--- | :--- | :--- | :--- |
| **PDF** | DOCX, TXT, Images (PNG/JPG) | PyMuPDF / python-docx | **v0.1.0 (Available)** |
| **DOCX** | PDF, TXT | python-docx / PyMuPDF | **v0.1.0 (Available)** |
| **TXT** | PDF, DOCX | PyMuPDF Paginated Generator | **v0.1.0 (Available)** |
| **PNG / JPG** | WEBP, BMP, ICO, PDF, PNG, JPG | Pillow Engine | **v0.1.0 (Available)** |
| **WEBP** | PNG, JPG, BMP | Pillow Engine | **v0.1.0 (Available)** |
| **PDF (Manipulate)**| Merged, Split, Compressed, Watermarked, Numbered, Rotated, 2-Up Print | PyMuPDF Studio Worker | **v0.2.0 (Available)** |
| **XLSX / CSV** | CSV, XLSX, Paginated PDF Table | openpyxl / pandas / PyMuPDF | **v0.2.0 (Available)** |
| **Markdown** | Formatted PDF (Headers, Bullets, Code) | PyMuPDF Layout Engine | **v0.2.0 (Available)** |
| **MP4 / MKV / AVI** | MP4, WEBM, Animated GIF, MP3, WAV | FFmpeg Transcoder | **v0.3.0 (Available)** |
| **MP3 / WAV / FLAC** | MP3, WAV, AAC, OGG, Normalized Volume | FFmpeg Audio Stream Engine | **v0.3.0 (Available)** |
| **ZIP / TAR / GZ** | Unpacked Directory, Safe Compressed Archive | Native Archive Engine (Anti-Bomb) | **v0.3.0 (Available)** |
| **JSON / XML / YAML**| JSON, XML, YAML, CSV, Code PDF, Checksums | PyYAML / pandas / ElementTree / Hashlib | **v0.3.0 (Available)** |

---

## 5. Technology Stack

- **Desktop Framework:** [Electron](https://www.electronjs.org/) (Sandboxed runtime, Context Isolation, strict CSP)
- **Frontend Architecture:** [React 18](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), [Lucide React](https://lucide.dev/)
- **Bundler:** [Vite 6](https://vitejs.dev/) with hot module replacement
- **Database & Local State:** [sql.js](https://sql.js.org/) (Official WebAssembly SQLite with persistent atomic disk sync)
- **Test Framework:** [Vitest](https://vitest.dev/)
- **Processing Engines:** Node.js workers, Python runtime (PyMuPDF, python-docx, Pillow), FFmpeg, 7-Zip

---

## 6. Architecture & Security Model

<p align="center">
  <img src="docs/images/system-architecture.jpg" alt="FileForge System Architecture" width="100%" />
</p>

```
+-------------------------------------------------------------------------+
|                          React 18 + TypeScript UI                       |
|   (Tailwind CSS, Lucide Icons, Framer Motion, React Flow Workflow UI)   |
+-------------------------------------------------------------------------+
                                    │
                  Context Isolation & Preload Bridge
                      (window.fileForge API)
                                    │
+-------------------------------------------------------------------------+
|                          Electron Main Process                          |
|  - Window Lifecycle & Native Dialogs                                   |
|  - Security & Content Security Policy (CSP) Enforcement                |
|  - Local File System Operations & Safe Path Resolution                 |
+-------------------------------------------------------------------------+
                                    │
          ┌─────────────────────────┴─────────────────────────┐
          │                                                   │
+──────────────────────+                            +─────────────────────+
| Conversion Engine    |                            | SQLite Data Layer   |
| Registry & Dispatch  |                            | (Local Settings,    |
+──────────────────────+                            |  History, Presets)  |
          │                                         +─────────────────────+
+─────────────────────────────────────────────────────────────+
|               Engines & Processing Modules                  |
|  - Documents (PDF, DOCX, XLSX, PPTX, TXT, MD, HTML)         |
|  - Images (Sharp / Canvas / Pillow)                         |
|  - Audio & Video (FFmpeg / FFprobe pipelines)               |
|  - Archives (7-Zip / Safe unpack with bomb defense)         |
|  - Developer Tools (Formatters, Diff, Hash, Crypto)         |
|  - OCR & AI (Tesseract / Local LLM / Whisper.cpp)           |
+─────────────────────────────────────────────────────────────+
```

### Security Measures:
1. `nodeIntegration: false` and `contextIsolation: true` in all BrowserWindow instances.
2. Renderer process cannot invoke arbitrary shell commands or access Node.js filesystem modules directly.
3. Strict Content Security Policy (CSP) blocking external scripts, fonts, and stylesheets.
4. Path sanitization preventing null-byte and directory traversal (`../`) attacks.
5. Decompression limits guarding against archive compression bombs.

---

## 7. Getting Started (Development Setup)

### Prerequisites
- [Node.js](https://nodejs.org/) v20+ or v22+
- [Git](https://git-scm.com/)
- [Python](https://www.python.org/) 3.10+ (for Python-based conversion workers)

### Installation
```powershell
# Clone the repository
git clone https://github.com/atram-06/FileForge.git
cd FileForge

# Install dependencies
npm install

# Run automated tests
npm test

# Typecheck code
npm run typecheck

# Build application packages
npm run build

# Run desktop application
npm start
```

---

## 8. Version Roadmap

- [x] **v0.0.1 — Project Foundation** *(Released)*: Electron + React + TypeScript + Tailwind UI scaffold, secure IPC, SQLite state layer, engine registry, and CI/CD pipelines.
- [x] **v0.1.0 — Basic File Converter** *(Released)*: Offline document (PDF, DOCX, TXT) and image (PNG, JPG, WEBP) conversion engines.
- [x] **v0.2.0 — PDF & Document Studio** *(Released)*: Merge, split, compress, watermark, page numbering, rotation, Markdown/Excel to PDF, and student print optimization.
- [x] **v0.3.0 — Universal File Converter** *(Released)*: Video & audio transcoding (FFmpeg), safe archive tools (ZIP, TAR, GZ with bomb defense), developer utilities (JSON, XML, YAML, CSV, code syntax PDF, checksums), and batch conversion queues.
- [x] **v0.3.1 — Git, Privacy & Device Data Fix** *(Released)*: Device-isolated SQLite & log storage via `app.getPath('userData')`, atomic DB writes, deduplicating legacy migration, and removal of hardcoded personal data.
- [x] **v0.3.2 — Complete Local History & Activity Tracking** *(Released)*: Full operation metadata in SQLite, live dashboard analytics, search/filter/sort, repeat/retry, CSV/JSON export, backup/restore, and retention/tracking controls.
- [x] **v0.3.3 — Complete Functional Stability Update** *(Released)*: Repaired and verified Document, PDF, Image, Audio/Video, Archive, Developer, and Batch Processing engines, live cancellation, dependency probing, and UI wiring.
- [x] **v0.3.4 — Offline Image Enhancement Studio** *(Released)*: Local OpenCV/Pillow enhancement workspace, before/after comparison slider, 2x/4x upscaling, background removal, tiled processing, and offline AI Model Manager.
- [x] **v0.4.0 — Security & Smart File Manager** *(Released)*: AES-256-GCM encryption/decryption, permanent PDF & image redaction, EXIF/document metadata scrubbing, SHA-256 & perceptual duplicate finder, storage analyzer, bulk renamer, and folder organizer.
- [ ] **v0.5.0 — Automation & Productivity**: Drag-and-drop workflow builder, folder monitoring, and system tray integration.
- [ ] **v0.6.0 — Offline AI & OCR Studio**: Local OCR (Tesseract), local LLM Q&A, and Whisper audio transcription.
- [ ] **v0.7.0 — Performance & Advanced Features**: GPU acceleration, stream processing, worker pools, and plugin SDK.
- [ ] **v0.8.0 — Testing & Public Beta**: Windows installer (NSIS) and public beta release.
- [ ] **v0.9.0 — Release Candidate**: Accessibility, comprehensive documentation, and performance benchmarks.
- [ ] **v1.0.0 — Official Public Release**: Production desktop release on GitHub.
- [ ] **v2.0.0 — Cross-Platform Expansion**: macOS and Linux distribution.

---

## 9. Contributing

Contributions are welcome! Please review [CONTRIBUTING.md](CONTRIBUTING.md) for branch management rules, conventional commit standards, and pull request procedures.

---

## 10. License

This project is licensed under the [MIT License](LICENSE).
