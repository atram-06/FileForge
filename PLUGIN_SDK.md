# FileForge Plugin SDK & Engine Extension Guide

FileForge (`v0.7.0+`) exposes a strongly typed **Engine Extension Interface** (`IConversionEngine` / `BasePluginEngine`) and an isolated external manifest loader in `engines/sdk.ts`.

---

## 1. Implementing a Built-In or Programmatic Engine

Extend `BasePluginEngine` from `engines/sdk.ts`:

```ts
import { BasePluginEngine } from './sdk';
import { FileItem, ConversionOptions, ConversionResult, ProgressListener } from '../src/shared/types';
import { resolveOutputPath } from './base';

export class CustomPluginEngine extends BasePluginEngine {
  readonly id = 'my-custom-plugin';
  readonly name = 'Custom Markdown Uppercaser';
  readonly supportedInputFormats = ['txt', 'md'];
  readonly supportedOutputFormats = ['txt'];

  async convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult> {
    const startTime = Date.now();
    const outPath = resolveOutputPath(inputFile.path, '_plugin', targetFormat, options);
    onProgress?.(100, 'Plugin conversion complete');
    return {
      success: true,
      outputPath: outPath,
      outputSizeBytes: 0,
      durationMs: Date.now() - startTime
    };
  }
}
```

Register your engine at startup via `EngineRegistry.getInstance().register(new CustomPluginEngine())`.

---

## 2. User-Installed Local Manifest Plugins

Place a `<plugin>.json` manifest + local worker script inside `app.getPath('userData')/plugins/`:

```json
{
  "id": "custom-csv-cleaner",
  "name": "Custom CSV Normalizer",
  "version": "1.0.0",
  "author": "Community Author",
  "description": "Normalizes delimiter encodings cleanly offline",
  "supportedInputFormats": ["csv"],
  "supportedOutputFormats": ["csv"],
  "workerScript": "csv_cleaner.py",
  "enabled": true
}
```

Security guarantees:
- Worker scripts are resolved strictly using `path.basename(workerScript)` inside the `userData/plugins/` folder to block directory traversal.
- Invalid or disabled manifests are safely skipped without crashing FileForge startup.
- Duplicate engine IDs are rejected cleanly by `EngineRegistry`.
