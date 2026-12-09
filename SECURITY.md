# FileForge Security Policy

## Offline Privacy Guarantee
FileForge is designed from the ground up to never transmit files, document contents, metadata, or telemetry over external networks.

## Threat Model & Protections
1. **Renderer Isolation:**
   - `nodeIntegration: false`
   - `contextIsolation: true`
   - Strict Content Security Policy (CSP) blocking external scripts and connections.
2. **Path Traversal Protection:**
   - All file paths requested from renderer are validated and normalized before access.
3. **Safe Subprocesses:**
   - External tools (FFmpeg, LibreOffice, Python workers) are executed with discrete argument arrays, avoiding raw shell interpolation.
4. **Data Retention:**
   - Temporary files are scrubbed upon job completion or app exit.
   - User database is stored strictly locally in `app.getPath('userData')`.
5. **Archive Safety:**
   - Extraction validates all paths with `os.path.commonpath`, rejects `..`/absolute paths and TAR symlinks, and enforces compression ratio and total uncompressed size limits.
6. **Authenticated Encryption & Permanent Redaction (v0.4.0):**
   - File encryption uses AES-256-GCM with PBKDF2-HMAC-SHA256 (310,000 iterations), random 16-byte salt, 12-byte nonce, and authenticated headers.
   - PDF redaction uses PyMuPDF `apply_redactions` to strip underlying text streams and images; image redaction overwrites pixel buffers and removes EXIF tags.
   - File deletion requires explicit user confirmation.
