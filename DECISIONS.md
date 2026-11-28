# Architectural Decision Records (ADR)

## ADR-001: Offline-First Architecture & Zero Cloud Dependency
- **Status:** Accepted
- **Context:** Most file conversion tools upload user data to external servers, compromising privacy and introducing data leaks.
- **Decision:** All file conversion, image manipulation, text extraction, and AI inference must be executed locally on the user's hardware. No compulsory cloud authentication, telemetry, or external API endpoints.
- **Consequences:** Ensures 100% data privacy. Requires bundling or dynamically managing local tools (e.g. FFmpeg, Python runtimes, Tesseract) with dependency availability checks.

## ADR-002: Electron + Vite + React + TypeScript + Tailwind CSS UI Layer
- **Status:** Accepted
- **Context:** The application requires a responsive, high-performance desktop interface with native OS integration (file drag-and-drop, shell dialogs, system tray).
- **Decision:** Use Electron with Vite as the build tool, React 18 for component architecture, TypeScript for type safety, and Tailwind CSS for modern styling.
- **Consequences:** Rapid frontend iteration, hot-module replacement during development, small bundle size compared to legacy Webpack, and strong typing across IPC boundaries.

## ADR-003: Isolated ContextBridge IPC with Strict Content Security Policy
- **Status:** Accepted
- **Context:** Security vulnerabilities in Electron applications typically stem from improper IPC handling or enabled Node.js integration in the renderer.
- **Decision:** Enable `contextIsolation: true`, `nodeIntegration: false`, and enforce a strict Content Security Policy. Expose only safe, typed methods via `contextBridge.exposeInMainWorld('fileForge', ...)`.
- **Consequences:** Prevents XSS-to-RCE vectors. All file operations, process spawns, and dialogs must pass through vetted IPC handlers in the main process.

## ADR-004: Modular Conversion Engine Registry with Common Interface
- **Status:** Accepted
- **Context:** FileForge must support dozens of file formats and diverse processing engines (PDF, images, audio, video, documents, code, archives).
- **Decision:** Establish an `IConversionEngine` contract and a centralized `EngineRegistry`. Each studio/module registers its engine implementation with metadata, input/output capabilities, and dependency checks.
- **Consequences:** Modules can be developed, tested, and upgraded independently. Adding a new engine requires zero refactoring of core orchestration.

## ADR-005: Zero-Native-Compile SQLite Layer
- **Status:** Accepted
- **Context:** Building native C++ Node addons (like `better-sqlite3`) on Windows frequently fails on end-user or developer machines lacking Visual Studio C++ build tools / MSBuild.
- **Decision:** Implement local SQLite storage utilizing SQL.js (WebAssembly SQLite) paired with local file synchronization and atomic disk persistence.
- **Consequences:** 100% portable across Windows 10/11, macOS, and Linux without native C++ compilation steps, providing standard SQLite query capability and persistent schema storage.
