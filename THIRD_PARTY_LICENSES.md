# Third-Party Licenses & Dependency Audit

FileForge is licensed under the MIT License (`LICENSE`). Below is the reviewed inventory of runtime and local Python dependencies used by FileForge.

## 1. Production Node / Electron Dependencies (`npm audit --omit=dev`: 0 vulnerabilities)

| Package | Purpose | License |
| :--- | :--- | :--- |
| `electron` | Cross-platform desktop shell | MIT |
| `react` / `react-dom` | Desktop UI rendering | MIT |
| `lucide-react` | Vector UI iconography | ISC |
| `sql.js` | WebAssembly SQLite engine | MIT |
| `clsx` | Conditional className utility | MIT |
| `tailwind-merge` | Tailwind class deduplication | MIT |

## 2. Python Local Processing Libraries

| Library | Purpose | License |
| :--- | :--- | :--- |
| `PyMuPDF` (`fitz`) | PDF rendering, merging, redaction, searchable PDF layers, HTML Story layout | **AGPL-3.0** (Dual commercial option available from Artifex) |
| `python-docx` | Word `.docx` generation & extraction | MIT |
| `Pillow` | Image transcoding, resize, crop, EXIF removal | HPND (MIT-style) |
| `opencv-python-headless` | Local filters, GrabCut, ONNX DNN inference | Apache-2.0 |
| `numpy` | Numerical array operations | BSD-3-Clause |
| `cryptography` | AES-256-GCM & PBKDF2-HMAC-SHA256 | Apache-2.0 / BSD-3-Clause |
| `defusedxml` | XXE-safe XML parsing | PSF-2.0 |
| `PyYAML` | YAML serialization & parsing | MIT |
| `Markdown` / `beautifulsoup4` | Markdown & HTML parsing | BSD-3-Clause / MIT |
| `Pygments` | Source code tokenization for Code-to-PDF | BSD-2-Clause |
| `pandas` / `openpyxl` | CSV / XLSX tabular conversions | BSD-3-Clause / MIT |
| `imageio-ffmpeg` | Bundled static LGPL/GPL FFmpeg executable management | BSD-2-Clause (FFmpeg binary license applies separately) |
| `openai-whisper` / `torch` | Offline speech-to-text transcription | MIT / BSD-3-Clause |
| `Windows.Media.Ocr` | Built-in OS Windows Runtime OCR API | OS Component License |

> **Security Review Summary:** Production runtime dependencies (`npm audit --omit=dev`) report **0 known vulnerabilities**. Development-only build dependencies (`electron-builder`, `vitest`, `tar`, `cross-spawn`) are isolated strictly to local developer machines / GitHub build runners and are not executed by end-users at runtime.
