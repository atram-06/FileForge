# FileForge Testing Guide

## 1. Automated Test Suites
- **Typecheck (Renderer & Main):** `npm run typecheck`
- **Unit & Engine Integration Suite (Vitest):** `npm test`
  - `tests/unit/engineRegistry.test.ts` — Engine registration & lookup
  - `tests/unit/formatDetector.test.ts` — Extension, MIME, and magic-byte detection
  - `tests/unit/utils.test.ts` — Path sanitization, file size formatting, job ID generation
  - `tests/unit/documentEngine.test.ts`, `pdfEngine.test.ts`, `imageEngine.test.ts`, `mediaEngine.test.ts`, `archiveEngine.test.ts`, `developerEngine.test.ts` — Conversion capability matrices & dependency probes
  - `tests/unit/privacyAndStorage.test.ts` — Device data isolation, atomic DB persistence, deduplicating legacy migration
  - `tests/unit/historyTracking.test.ts` — History metadata, filtering/sorting, stats, CSV/JSON export & backup restore, retention & tracking disable
  - `tests/unit/engineStability.test.ts` — Real offline end-to-end execution of all 6 engines, security defenses (path traversal, wrong PDF password, corrupt archives), and `AbortSignal` cancellation
- **Python Functional Smoke Suite:** `python tests/functional_test.py`
- **Production Bundle Verification:** `npm run build`

## 2. Offline Verification
All unit, engine stability, and functional tests run strictly offline without network access.
