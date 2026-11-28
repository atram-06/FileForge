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
   - User database is stored strictly locally.
