# FileForge Supported Conversion Matrix

This document tracks format and operation support verified in FileForge.

## Conversion Support Tiers
- **Tier 1 (Core Offline):** Bundled/local Python workers (`PyMuPDF`, `python-docx`, `Pillow`, `pandas`, `openpyxl`, `PyYAML`, `defusedxml`) and `imageio-ffmpeg` static FFmpeg.
- **Tier 2 (Optional System Codecs):** Optional formats like HEIC when `pillow-heif` is present.
- **Tier 3 (AI/ML Models):** Optional local AI enhancement, OCR, and Whisper models (introduced in v0.3.4 / v0.6.0).

## Document Formats (`DocumentEngine` — Verified v0.3.3)

| Input Format | Output Formats | Processing Engine | Notes & Limitations |
| :--- | :--- | :--- | :--- |
| PDF | DOCX, TXT | PyMuPDF + python-docx | Preserves headings & paragraphs; complex floating vector layouts simplified |
| DOCX | PDF, TXT | python-docx + PyMuPDF Story | Preserves headings, bold/italic/underline & tables |
| TXT | PDF, DOCX | PyMuPDF Story + python-docx | Word-wrapped pagination |
| Markdown (.md) | PDF, DOCX | Python-Markdown + PyMuPDF Story / python-docx | Preserves headings, lists, tables & fenced code |
| HTML / HTM | PDF | PyMuPDF Story | Offline HTML+CSS pagination |
| XLSX / XLS | PDF, CSV | pandas + openpyxl + PyMuPDF Story | Tabular landscape PDF or CSV |
| CSV | PDF, XLSX | pandas + openpyxl + PyMuPDF Story | Tabular landscape PDF or Excel |
| PPTX | PDF | zipfile + defusedxml + PyMuPDF Story | Slide titles & bullet hierarchy preserved; animations/complex shapes omitted |

## PDF Studio (`PdfEngine` — Verified v0.3.3)
- Merge multi-PDF (with reordering & page counts), Split (every page, single/multi ranges, every N pages, extract selected), Compress (balanced/aggressive), Rotate, Watermark (opacity control), Page Numbers, Delete Pages, Rearrange Pages, Duplicate Pages, Extract Images, Extract Text, Extract Tables (CSV/XLSX), Edit Metadata, Password Protect (AES-256), Unlock PDF (password verified), Student 2-Up / 4-Up Print Optimize (with grayscale), and Page Preview thumbnails.

## Image Formats (`ImageEngine` — Verified v0.3.3)

| Input Format | Output Formats | Processing Engine | Operations |
| :--- | :--- | :--- | :--- |
| PNG, JPG, JPEG, WEBP, BMP, TIFF, GIF, ICO | PNG, JPG, JPEG, WEBP, BMP, TIFF, GIF, ICO, PDF | Pillow + PyMuPDF | Quality, Resize, Aspect Ratio, Crop, Rotate, Flip, EXIF Strip, Multi-image to PDF |
| SVG | PNG, JPG, WEBP, BMP, TIFF, GIF, ICO, PDF | PyMuPDF SVG Rasterizer + Pillow | Vector rasterization |
| PDF | PNG, JPG, WEBP | PyMuPDF + Pillow | Configurable DPI page rendering |
| HEIC / HEIF | Standard images | Pillow + optional `pillow-heif` | Supported where `pillow-heif` is installed |

## Audio & Video Formats (`MediaEngine` — Verified v0.3.3)

| Input Format | Output Formats | Processing Engine | Operations |
| :--- | :--- | :--- | :--- |
| MP4, MKV, MOV, AVI, WEBM, GIF | MP4, MKV, AVI, WEBM, GIF, MP3, WAV, FLAC, AAC, OGG, Thumbnail (JPG/PNG) | FFmpeg (`imageio-ffmpeg`) | Transcode, CRF Compress, Scale Resolution, Trim, Audio Extract, Thumbnail, A/V Merge |
| MP3, WAV, FLAC, AAC, OGG, M4A | MP3, WAV, FLAC, AAC, OGG, M4A | FFmpeg (`imageio-ffmpeg`) | Transcode, Bitrate Adjust, Trim, Loudness Normalization |

## Archive Formats (`ArchiveEngine` — Verified v0.3.3)
- Create & safe extract: `ZIP`, `TAR`, `GZ`, `TAR.GZ` (with archive preview, selective extraction, compression level 0–9, `os.path.commonpath` traversal defense, symlink blocking, and zip-bomb ratio/size defense).

## Developer & Structured Data (`DeveloperEngine` — Verified v0.3.3)
- Bidirectional: `JSON <-> YAML`, `JSON <-> XML`, `YAML <-> XML`, `JSON <-> CSV`.
- Inline Formatters & Validators: JSON, XML (`defusedxml`), YAML, Base64 encode/decode, URL encode/decode.
- Code-to-PDF (wrapped monospace with line numbers) & Checksums (SHA-256, SHA-512, MD5 generation & verification).
