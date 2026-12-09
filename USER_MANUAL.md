# FileForge User Manual (`v0.9.0+`)

FileForge is an offline-first desktop file converter, editor, security suite, automation engine, and local AI workspace. All file operations run locally on your machine.

---

## 1. Navigation & Workspaces

Use the collapsible left sidebar or global keyboard shortcuts to jump between tools:
- **Home Dashboard (`Ctrl+1`):** Real-time SQLite operation statistics, daily/weekly activity breakdown, and quick launch dropzone.
- **Universal Converter (`Ctrl+2`):** Multi-format drag-and-drop conversion across documents, images, audio, video, archives, and developer data.
- **Batch Processing:** Parallel bounded worker queue with Pause/Resume, Cancel, Retry, custom destination folder, and duplicate-safe auto-renaming.
- **Document Studio:** Bidirectional PDF ↔ DOCX, PDF → TXT, TXT ↔ PDF/DOCX, Markdown → PDF/DOCX, HTML → PDF, CSV ↔ XLSX, XLSX/CSV/PPTX → PDF.
- **PDF Studio (`Ctrl+3`):** Merge (with drag reordering & page counts), Split (`every_page`, `every_n`, ranges, custom ranges, extract), Compress, Rotate, Watermark, Page Numbers, Delete/Rearrange/Duplicate pages, Extract Text/Images/Tables, Metadata Editor, AES-256 Password Protect/Unlock, and 2-Up/4-Up grayscale Print Optimization.
- **Image Studio & AI Image Enhancer (`Ctrl+4`):** Format conversions, SVG rasterization, EXIF removal, 14 manual adjustments, before/after comparison slider, 2x/4x upscaling, background transparency/replacement, tiled processing for large images, and optional local `.onnx` AI Model Manager.
- **Video & Audio Studios:** Offline FFmpeg transcoding, trimming, compression, resolution scaling, bitrate control, loudness normalization, thumbnail extraction, and A/V merging.
- **Archive Studio:** ZIP, TAR, GZ, and TAR.GZ creation, archive preview, selective extraction, and zip-bomb / path-traversal protections.
- **Developer Studio:** JSON, XML, YAML, CSV cross-converters, inline formatters/validators, Base64/URL utilities, syntax-wrapped Code-to-PDF, and SHA-256/SHA-512/MD5 checksum verification.
- **Security & Privacy (`Ctrl+Shift+S`):** Authenticated AES-256-GCM encryption (`.ffenc`), EXIF/document metadata scrubbing, permanent PDF & image redaction, and SHA-256 file integrity comparison.
- **Smart File Manager:** Exact duplicate detection (SHA-256), perceptual duplicate image detection (dHash), storage analyzer, regex/template bulk renaming with dry-run preview, folder organizer (`by_type` / `by_date`), and explicit confirmation-gated deletion.
- **Automation Studio (`Ctrl+Shift+A`):** Visual drag-and-drop multi-step pipeline builder, built-in workflow presets, JSON export/import, explicitly opted-in scoped folder watcher with infinite-loop protection, local interval scheduler, and background task queue.
- **OCR Studio & Offline AI Studio:** Offline text extraction (`TXT`, `DOCX`), text-searchable PDF generation (`render_mode=3`), local BM25 Document Assistant Q&A/summarizer/study notes with `[Page N]` source citations, and offline Whisper `.srt`/`.vtt`/`.txt` transcription.
- **Activity History (`Ctrl+H`) & Settings (`Ctrl+,`) & About:** Complete searchable/filterable SQLite history, CSV/JSON export, backup/restore, retention & tracking controls, Light/Dark mode, Performance Modes (`Low Resource`, `Balanced`, `High Performance`), and privacy-safe diagnostic export.

---

## 2. Keyboard Shortcuts

Press **`Ctrl + /`** anywhere in FileForge to open the interactive shortcuts dialog:
- **`Ctrl + O`**: Select Input Files
- **`Ctrl + H`**: Activity History
- **`Ctrl + Shift + A`**: Automation Studio
- **`Ctrl + Shift + S`**: Security & Privacy Studio
- **`Ctrl + ,`**: Settings
- **`Ctrl + 1 .. 5`**: Quick switch between Dashboard, Universal Converter, PDF Studio, AI Image Enhancer, and Automation Studio
- **`Tab` / `Shift + Tab`**: Accessible keyboard focus navigation with high-contrast focus rings
