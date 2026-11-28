import { IConversionEngine } from './base';
import { EngineInfo } from '../src/shared/types';

export class EngineRegistry {
  private static instance: EngineRegistry;
  private engines: Map<string, IConversionEngine> = new Map();

  private constructor() {}

  public static getInstance(): EngineRegistry {
    if (!EngineRegistry.instance) {
      EngineRegistry.instance = new EngineRegistry();
    }
    return EngineRegistry.instance;
  }

  public register(engine: IConversionEngine): void {
    if (this.engines.has(engine.id)) {
      throw new Error(`Engine with ID "${engine.id}" is already registered.`);
    }
    this.engines.set(engine.id, engine);
  }

  public get(id: string): IConversionEngine | undefined {
    return this.engines.get(id);
  }

  public getAll(): IConversionEngine[] {
    return Array.from(this.engines.values());
  }

  public async getEngineInfos(): Promise<EngineInfo[]> {
    const list: EngineInfo[] = [];
    for (const engine of this.engines.values()) {
      const info = await engine.getInfo();
      list.push(info);
    }
    return list;
  }

  public findEngineFor(sourceFormat: string, targetFormat: string): IConversionEngine | undefined {
    const src = sourceFormat.toLowerCase();
    const dst = targetFormat.toLowerCase();
    for (const engine of this.engines.values()) {
      if (engine.canConvert(src, dst)) {
        return engine;
      }
    }
    return undefined;
  }
}
