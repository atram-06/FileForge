# FileForge System Architecture

## 1. Architectural Philosophy
FileForge is designed around strict **Offline-First**, **Zero-Telemetry**, and **Privacy-by-Design** principles. Every byte processed by FileForge remains on the user's local machine.

```
+-------------------------------------------------------------------------+
|                          React 18 + TypeScript UI                       |
|   (Tailwind CSS, Lucide Icons, Framer Motion, React Flow Workflow UI)   |
+-------------------------------------------------------------------------+
                                    |
                  Context Isolation & Preload Bridge
                      (window.fileForge API)
                                    |
+-------------------------------------------------------------------------+
|                          Electron Main Process                          |
|  - Window Lifecycle & Native Dialogs                                   |
|  - Security & Content Security Policy (CSP) Enforcement                |
|  - Local File System Operations & Safe Path Resolution                 |
+-------------------------------------------------------------------------+
                                    |
          +-------------------------+-------------------------+
          |                                                   |
+----------------------+                            +---------------------+
| Conversion Engine    |                            | SQLite Data Layer   |
| Registry & Dispatch  |                            | (Local Settings,    |
+----------------------+                            |  History, Presets)  |
          |                                         +---------------------+
+-------------------------------------------------------------+
|               Engines & Processing Modules                  |
|  - Documents (PDF, DOCX, XLSX, PPTX, TXT, MD, HTML)         |
|  - Images (Sharp / Canvas / Pillow / Netpbm)                |
|  - Audio & Video (FFmpeg / FFprobe pipelines)               |
|  - Archives (7-Zip / node-archiver / safe unpack)           |
|  - Developer Tools (Formatters, Diff, Hash, Crypto)         |
|  - OCR & AI (Tesseract / PaddleOCR / Local LLM / Whisper)   |
|  - Automation & Folder Watcher Subsystem                    |
+-------------------------------------------------------------+
```

## 2. Layered Architecture

### Layer 1: Presentation (Renderer)
- Built with React, TypeScript, and Tailwind CSS.
- Completely isolated from Node.js runtime (`nodeIntegration: false`, `contextIsolation: true`).
- Communicates exclusively through typed IPC methods declared in `src/shared/types`.

### Layer 2: Secure Preload Bridge
- Utilizes Electron's `contextBridge.exposeInMainWorld('fileForge', api)`.
- Enforces strict parameter validation, preventing arbitrary shell command execution or untrusted path traversal.

### Layer 3: Main Process & IPC Gateway
- Central orchestration in `src/main/index.ts`.
- Modular IPC handler registration under `src/main/ipc/`.
- System resource monitoring (CPU, RAM, disk space).

### Layer 4: Conversion Engine Registry
- Defines `IConversionEngine` contract:
  ```typescript
  interface IConversionEngine {
    id: string;
    name: string;
    supportedInputFormats: string[];
    supportedOutputFormats: string[];
    checkDependencies(): Promise<DependencyStatus>;
    validate(input: ConversionInput): Promise<ValidationResult>;
    convert(job: ConversionJob, onProgress: ProgressCallback): Promise<ConversionResult>;
    cancel(jobId: string): Promise<boolean>;
  }
  ```
- Ensures new engines can be registered cleanly without modifying existing modules.

### Layer 5: Local Database & Storage Manager
- Local SQLite database stored in standard user application data directory.
- Stores non-sensitive metadata: conversion history, saved presets, automation workflows, UI preferences.
- Zero external database connections or network sockets.

## 3. Security Architecture
1. **Disabled Node Integration:** Renderers cannot access `fs`, `child_process`, or system handles directly.
2. **Strict Content Security Policy (CSP):** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:;`.
3. **Safe Subprocess Execution:** Process arguments are passed as discrete array parameters, preventing command injection.
4. **Archive Decompression Protections:** Defense against zip bombs, relative path traversal (`../`), and symlink attacks.
5. **No Telemetry / No Network Egress:** Core operations run in completely offline sandboxes.
