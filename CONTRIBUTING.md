# Contributing to FileForge

## Core Principles
1. **100% Offline Processing:** All file conversion, editing, and AI features must execute locally without external uploads or hidden telemetry.
2. **Privacy & Git Hygiene:** Never commit SQLite databases, logs, user files, temporary files, AI weights, or device-specific paths.
3. **Preserve Originals:** Never overwrite or delete original user files without explicit confirmation.

## Development Workflow
1. Create a feature or fix branch from `main`.
2. Run `npm run typecheck`, `npm test`, and `npm run build` before committing.
3. Use conventional commits (`feat(...)`, `fix(...)`, `docs(...)`, `perf(...)`, `test(...)`).
4. Update `CHANGELOG.md`, `FEATURE_STATUS.md`, and `TEST_REPORT.md` when adding or repairing capabilities.
