# FileForge Troubleshooting Guide

## 1. Python Worker Missing Dependency
- **Symptom:** An engine reports `Missing Python module(s)` in Settings or conversion error.
- **Resolution:** Ensure Python 3.10+ is on `PATH` and install required packages (`PyMuPDF`, `python-docx`, `Pillow`, `pandas`, `openpyxl`, `PyYAML`, `defusedxml`, `Markdown`, `imageio-ffmpeg`).

## 2. PDF Password Unlock Fails
- **Symptom:** `Incorrect PDF password` error when unlocking an encrypted PDF.
- **Resolution:** Verify the exact user or owner password; FileForge strictly validates passwords and never bypasses encryption.

## 3. Archive Extraction Blocked
- **Symptom:** `Path traversal detected` or `zip bomb defense` error.
- **Resolution:** FileForge blocks archives containing `../` traversal paths, symlinks escaping the target directory, or excessive decompression ratios (>100:1 / >1 GB). Use selective extraction or inspect the archive preview first.

## 4. Local History Location
- **Path:** History is stored per-device inside `app.getPath('userData')/fileforge.sqlite` (e.g., `%APPDATA%\fileforge\fileforge.sqlite` on Windows) and is never synced to Git.
