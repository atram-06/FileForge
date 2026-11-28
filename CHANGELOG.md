# Changelog

All notable changes to FileForge will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.1] - 2026-11-28

### Added
- **Project Foundation:** Initial desktop application architecture built on Electron, Vite, React 18, TypeScript, and Tailwind CSS.
- **Secure IPC Layer:** Implemented context isolation, disabled Node integration in the renderer, and exposed a strictly typed `window.fileForge` bridge.
- **UI Dashboard:** Created modern 19-module responsive navigation sidebar, quick-action tiles, recent conversions pane, system resource indicators, and theme toggling (light/dark mode).
- **Universal Drag-and-Drop:** Universal file drop zone supporting multi-file selection, MIME-type and extension detection, and file metadata display.
- **Engine Architecture:** Established `IConversionEngine` interface and `EngineRegistry` to decouple conversion logic across all 15 studios.
- **Local Database:** Initialized SQLite data layer schema for persistent conversion logs, user presets, and application settings without cloud dependencies.
- **Documentation Suite:** Comprehensive `ARCHITECTURE.md`, `DECISIONS.md`, `ROADMAP.md`, `PROJECT_STATUS.md`, `TEST_REPORT.md`, `BUG_TRACKER.md`, and `SUPPORTED_FORMATS.md`.
- **CI/CD Workflows:** Automated GitHub Actions workflows for continuous integration, multi-node testing, and Windows builds.
- **Automated Tests:** Unit and integration test suite using Vitest verifying IPC security boundaries, engine registration, and file formatting utilities.
