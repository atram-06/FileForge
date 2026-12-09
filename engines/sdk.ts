import fs from 'fs';
import path from 'path';
import {
  ConversionOptions,
  ConversionResult,
  IConversionEngine,
  ProgressListener,
  resolveOutputPath,
  runPythonWorker
} from './base';
import { EngineRegistry } from './registry';
import { EngineInfo, FileItem, PluginDescriptor } from '../src/shared/types';
import { resolveStoragePaths } from '../src/main/storage/paths';

export interface FileForgePluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  category?: string;
  supportedInputFormats: string[];
  supportedOutputFormats: string[];
  workerScript?: string;
  enabled?: boolean;
}

/**
 * Base helper class for authoring FileForge engine plugins with zero boilerplate.
 */
export abstract class BasePluginEngine implements IConversionEngine {
  abstract readonly id: string;
  abstract readonly name: string;
  readonly category: string = 'plugin';
  abstract readonly supportedInputFormats: readonly string[];
  abstract readonly supportedOutputFormats: readonly string[];

  async checkDependencies(): Promise<{
    available: boolean;
    status: 'ready' | 'missing' | 'optional_missing';
    message?: string;
    version?: string;
  }> {
    return { available: true, status: 'ready', message: 'Plugin engine ready', version: '1.0.0' };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    return (
      this.supportedInputFormats.includes(sourceFormat.toLowerCase()) &&
      this.supportedOutputFormats.includes(targetFormat.toLowerCase())
    );
  }

  abstract convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult>;

  async getInfo(): Promise<EngineInfo> {
    const deps = await this.checkDependencies();
    return {
      id: this.id,
      name: this.name,
      category: this.category,
      supportedInputFormats: [...this.supportedInputFormats],
      supportedOutputFormats: [...this.supportedOutputFormats],
      isAvailable: deps.available,
      version: deps.version,
      dependencyStatus: deps.status,
      dependencyMessage: deps.message
    };
  }
}

export function getUserPluginsDir(): string {
  const { userDataDir } = resolveStoragePaths();
  const dir = path.join(userDataDir, 'plugins');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function validatePluginManifest(raw: unknown): raw is FileForgePluginManifest {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.trim().length > 0 &&
    typeof obj.name === 'string' &&
    obj.name.trim().length > 0 &&
    Array.isArray(obj.supportedInputFormats) &&
    Array.isArray(obj.supportedOutputFormats)
  );
}

/**
 * Registers valid external JSON + Python-worker plugin manifests from `userData/plugins/`.
 */
export function loadExternalPlugins(registry = EngineRegistry.getInstance()): PluginDescriptor[] {
  const pluginsDir = getUserPluginsDir();
  const loaded: PluginDescriptor[] = [];

  for (const engine of registry.getAll()) {
    loaded.push({
      id: engine.id,
      name: engine.name,
      version: 'builtin',
      author: 'FileForge Core',
      description: `${engine.category} built-in engine (${engine.supportedInputFormats.length} inputs)`,
      supportedInputFormats: [...engine.supportedInputFormats],
      supportedOutputFormats: [...engine.supportedOutputFormats],
      source: 'builtin',
      enabled: true
    });
  }

  if (!fs.existsSync(pluginsDir)) return loaded;

  for (const entry of fs.readdirSync(pluginsDir)) {
    if (!entry.endsWith('.json')) continue;
    try {
      const manifestPath = path.join(pluginsDir, entry);
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      if (!validatePluginManifest(parsed)) continue;

      const enabled = parsed.enabled !== false;
      const descriptor: PluginDescriptor = {
        id: parsed.id,
        name: parsed.name,
        version: parsed.version || '1.0.0',
        author: parsed.author || 'Community',
        description: parsed.description || 'Custom FileForge plugin engine',
        supportedInputFormats: parsed.supportedInputFormats.map((s) => s.toLowerCase()),
        supportedOutputFormats: parsed.supportedOutputFormats.map((s) => s.toLowerCase()),
        source: 'user-plugin',
        enabled
      };
      loaded.push(descriptor);

      if (enabled && parsed.workerScript && !registry.get(parsed.id)) {
        const scriptFull = path.resolve(pluginsDir, path.basename(parsed.workerScript));
        if (fs.existsSync(scriptFull)) {
          const pluginEngine: IConversionEngine = {
            id: parsed.id,
            name: parsed.name,
            category: parsed.category || 'plugin',
            supportedInputFormats: descriptor.supportedInputFormats,
            supportedOutputFormats: descriptor.supportedOutputFormats,
            checkDependencies: async () => ({ available: true, status: 'ready', message: 'User plugin loaded' }),
            canConvert: (src, dst) =>
              descriptor.supportedInputFormats.includes(src.toLowerCase()) &&
              descriptor.supportedOutputFormats.includes(dst.toLowerCase()),
            convert: async (inputFile, targetFormat, options, onProgress) => {
              const outPath = resolveOutputPath(inputFile.path, '_plugin', targetFormat, options);
              return runPythonWorker(scriptFull, [inputFile.path, outPath, targetFormat], Date.now(), outPath, options, onProgress);
            },
            getInfo: async () => ({
              id: parsed.id,
              name: parsed.name,
              category: parsed.category || 'plugin',
              supportedInputFormats: descriptor.supportedInputFormats,
              supportedOutputFormats: descriptor.supportedOutputFormats,
              isAvailable: true,
              version: descriptor.version,
              dependencyStatus: 'ready'
            })
          };
          registry.register(pluginEngine);
        }
      }
    } catch {
      // Skip invalid plugin manifest safely
    }
  }

  return loaded;
}
