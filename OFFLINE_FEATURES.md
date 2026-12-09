# FileForge Offline Capabilities Matrix

Every conversion, manipulation, and history operation listed below executes **100% locally** on your device with zero internet access required.

| Studio / Subsystem | Offline Capabilities | Network Required? |
| :--- | :--- | :--- |
| **Document Studio** | PDF↔DOCX, PDF→TXT, TXT↔PDF, TXT→DOCX, DOCX→TXT, MD→PDF/DOCX, HTML→PDF, CSV↔XLSX, XLSX/CSV→PDF, PPTX→PDF | **No** |
| **PDF Studio** | Merge, Split (every page, N pages, custom ranges, extract), Compress, Rotate, Watermark, Page Numbers, Delete/Rearrange/Duplicate Pages, Extract Images/Text/Tables, Edit Metadata, AES-256 Protect & Unlock, 2-Up/4-Up Print Optimize, Page Previews | **No** |
| **Image Studio** | JPG, PNG, WEBP, BMP, TIFF, GIF, ICO, SVG rasterization, Resize, Crop, Rotate, Flip, Quality, EXIF/Metadata removal, Multi-image PDF, PDF→Images | **No** |
| **AI Image Enhancer** | Brightness, Contrast, Saturation, Sharpness, Exposure, Gamma, Highlights, Shadows, Temp, Color Balance, Auto Enhance, Denoise, Deblur, 2x/4x Super-Res, Restoration, Background Removal, Tiled Processing, Local ONNX Models | **No** (Optional model download only) |
| **Security & Privacy** | AES-256-GCM Encryption/Decryption, EXIF & Document Metadata Scrubbing, Permanent PDF/Image Redaction, Integrity Hash Comparison | **No** |
| **Smart File Manager** | Exact Duplicate Finder (SHA-256), Perceptual Duplicate Image Finder (dHash), Storage Analyzer, Bulk Renamer, Folder Organizer | **No** |
| **Automation & Productivity** | Drag-and-drop visual workflow builder, chained offline pipelines, explicit scoped folder monitoring with loop guard, local task scheduler, background queue, tray & shortcuts | **No** |
| **Offline AI & OCR Studio** | Local OCR (Windows WinRT OCR / Tesseract / EasyOCR), Searchable PDF generation, TXT/DOCX export, BM25/GGUF Document Assistant w/ `[Page N]` citations, and Whisper SRT/VTT/TXT transcription | **No** (Optional extra Whisper/LLM weights only) |
| **Audio & Video Studio** | FFmpeg transcoding, CRF compression, resolution scaling, trimming, audio extraction, bitrate adjustment, loudness normalization, thumbnail extraction, A/V merge | **No** |
| **Archive Studio** | ZIP, TAR, GZ, TAR.GZ creation, archive preview, selective extraction, path traversal & zip-bomb defenses | **No** |
| **Developer Studio** | JSON/XML/YAML/CSV conversions, formatters & validators, Base64 & URL encode/decode, Code-to-PDF, SHA-256/SHA-512/MD5 generation & verification | **No** |
| **Batch Processing** | Multi-file queue, pause/resume, cancel, retry, custom destination, duplicate-safe naming | **No** |
| **Local History & Settings** | Device-local SQLite tracking, search/filter/sort, CSV/JSON export, manual backup/restore, retention & privacy controls | **No** |
