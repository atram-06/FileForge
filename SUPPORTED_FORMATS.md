# FileForge Supported Conversion Matrix

This document tracks format support across all versions of FileForge.

## Conversion Support Tiers
- **Tier 1 (Core Offline):** Native libraries and self-contained workers (Zero external installs required).
- **Tier 2 (Tool-Assisted):** Requires local tool presence (e.g. FFmpeg, Pandoc, LibreOffice) detected automatically.
- **Tier 3 (AI/ML Models):** Optional local models (e.g. Whisper, Tesseract, Local LLM) downloadable on demand.

## Document Formats (Module 1 & 2)

| Input Format | Output Formats | Processing Engine | Target Version |
| :--- | :--- | :--- | :--- |
| PDF | DOCX, TXT, Images (PNG/JPG) | pdf2docx / PyMuPDF | v0.1.0 |
| DOCX | PDF, TXT, Markdown | python-docx / LibreOffice Headless | v0.1.0 |
| TXT | PDF, DOCX | Native PDF Generator | v0.1.0 |
| Markdown (.md) | HTML, PDF, DOCX | Pandoc / Built-in Parser | v0.2.0 |
| HTML | PDF, Markdown | Headless Chromium / Pandoc | v0.2.0 |
| XLSX / XLS | PDF, CSV | openpyxl | v0.2.0 |
| PPTX / PPT | PDF, Images | python-pptx / LibreOffice | v0.2.0 |

## Image Formats (Module 3)

| Input Format | Output Formats | Processing Engine | Target Version |
| :--- | :--- | :--- | :--- |
| PNG | JPG, WEBP, BMP, ICO, PDF | Sharp / Canvas | v0.1.0 |
| JPG / JPEG | PNG, WEBP, BMP, PDF | Sharp / Canvas | v0.1.0 |
| WEBP | PNG, JPG, BMP | Sharp / Canvas | v0.1.0 |
| BMP | PNG, JPG, WEBP | Sharp / Canvas | v0.2.0 |
| SVG | PNG, JPG, WEBP | Sharp / Resvg | v0.3.0 |
| TIFF / GIF | PNG, JPG, WEBP | Sharp / Pillow | v0.3.0 |

## Audio & Video Formats (Modules 4 & 5)

| Input Format | Output Formats | Processing Engine | Target Version |
| :--- | :--- | :--- | :--- |
| MP4, MKV, MOV, AVI | MP4, WEBM, GIF, MP3, WAV | FFmpeg | v0.3.0 |
| MP3, WAV, FLAC, AAC | MP3, WAV, OGG, M4A | FFmpeg | v0.3.0 |

## Developer & Structured Data Formats (Module 7)

| Input Format | Output Formats | Processing Engine | Target Version |
| :--- | :--- | :--- | :--- |
| JSON | XML, YAML, CSV | Native TypeScript Engine | v0.3.0 |
| XML | JSON, YAML | Native TypeScript Engine | v0.3.0 |
| YAML | JSON, XML | Native TypeScript Engine | v0.3.0 |
| CSV | JSON, XLSX | Native TypeScript Engine | v0.3.0 |
