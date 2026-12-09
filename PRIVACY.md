# FileForge Privacy Policy & Device Data Isolation

## 1. Zero Cloud Uploads & Offline Processing
FileForge executes all file conversions, document manipulations, media transcoding, and local history storage strictly on your device. No user files, filenames, conversion logs, or system metrics are transmitted to external servers.

## 2. Device-Specific Data Storage
- **Persistent User Data (`app.getPath('userData')`):** Local SQLite databases (`fileforge.sqlite`), application logs (`logs/`), local backups (`backups/`), and optional downloaded AI models (`models/`) are stored exclusively inside the operating system's per-user application data directory (for example, `%APPDATA%\fileforge` on Windows).
- **Temporary Processing Files:** Transient files created during conversions are placed inside the OS temporary directory (`app.getPath('temp')/fileforge-temp`) and cleaned up upon completion and application exit.
- **Git & Source Isolation:** Runtime databases, WAL/SHM files, logs, caches, temporary files, user outputs, and secrets are strictly excluded from version control via `.gitignore`. Cloning or pulling the repository on a second device never transfers Device A's local history or settings to Device B.

## 3. Pre-v0.3.1 Audit Disclosure
- During the v0.3.1 privacy audit, a hardcoded sample filename (`KR24 - B.Tech (3-1) REGULAR EXAMINATION.pdf`) and hardcoded path (`C:\Users\User\Downloads\FileForge`) were identified in earlier UI commits (`e4b892a`) along with repo-local runtime logging in `src/main/index.ts`.
- All hardcoded personal filenames and paths have been removed from the codebase, runtime logs have been redirected to `userData/logs`, and legacy repo-local database fallback paths have been replaced with safe, deduplicated migration into `userData`.
- Existing Git history was preserved intact without history rewriting.

## 4. User Control
- Local history stays solely on the device that created it.
- Clearing or deleting history records does not delete original input files or converted output files unless explicitly requested by the user.
