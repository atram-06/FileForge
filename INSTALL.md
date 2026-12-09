# FileForge Installation & Upgrade Guide

---

## 1. Windows Installation Options

1. **Windows Setup Wizard (`FileForge-Setup-<version>-x64.exe`):**
   - Double-click the installer from GitHub Releases.
   - Choose your preferred installation directory (per-user install, no Administrator privileges required).
   - Desktop and Start Menu shortcuts are created automatically.
2. **Portable Executable (`FileForge-Portable-<version>-x64.exe`):**
   - Run directly from any folder or USB drive without installation.

---

## 2. Preserving Data Across Upgrades & Uninstalls

- FileForge stores your device-local SQLite history (`fileforge.sqlite`), workflow definitions, logs, and AI models inside the standard Electron user data directory (`%APPDATA%\fileforge`).
- Upgrading from an earlier version (e.g., `v0.7.0` -> `v0.8.0` -> `v0.9.0`) **automatically preserves** your entire local conversion history, saved presets, workflows, and settings.
- Uninstalling FileForge via Windows Settings retains your `%APPDATA%\fileforge` data unless you manually delete that folder.

---

## 3. Offline Engine Runtime Prerequisites (Windows)

- **Built-in WebAssembly SQLite & FFmpeg:** SQLite (`sql.js`) and static FFmpeg (`imageio-ffmpeg`) run locally without compilation tools.
- **Python 3.10–3.13 Workers:** Document, PDF, Image, Security, OCR, and AI workers require Python 3 (`python` on `PATH`) with dependencies listed in `requirements.txt` (`PyMuPDF`, `python-docx`, `Pillow`, `opencv-python-headless`, `cryptography`, `defusedxml`, `PyYAML`, `Markdown`, `pandas`, `openpyxl`, `openai-whisper`).
- Check engine readiness anytime inside **About & Diagnostics -> Registered Offline Engines Status**.
