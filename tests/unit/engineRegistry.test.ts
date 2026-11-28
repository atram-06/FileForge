import { describe, it, expect, beforeEach } from 'vitest';
import { EngineRegistry } from '../../engines/registry';
import { IConversionEngine, ConversionResult } from '../../engines/base';
import { FileItem, EngineInfo } from '../../src/shared/types';

class MockPdfEngine implements IConversionEngine {
  readonly id = 'mock-pdf-engine';
  readonly name = 'Mock PDF Engine';
  readonly category = 'documents';
  readonly supportedInputFormats = ['pdf'];
  readonly supportedOutputFormats = ['docx', 'txt'];

  async checkDependencies() {
    return { available: true, status: 'ready' as const };
  }

  canConvert(sourceFormat: string, targetFormat: string): boolean {
    return (
      this.supportedInputFormats.includes(sourceFormat.toLowerCase()) &&
      this.supportedOutputFormats.includes(targetFormat.toLowerCase())
    );
  }

  async convert(inputFile: FileItem, targetFormat: string): Promise<ConversionResult> {
    return {
      success: true,
      outputPath: `${inputFile.path}.${targetFormat}`,
      durationMs: 50
    };
  }

  async getInfo(): Promise<EngineInfo> {
    return {
      id: this.id,
      name: this.name,
      category: this.category,
      supportedInputFormats: [...this.supportedInputFormats],
      supportedOutputFormats: [...this.supportedOutputFormats],
      isAvailable: true,
      dependencyStatus: 'ready'
    };
  }
}

describe('EngineRegistry', () => {
  let registry: EngineRegistry;

  beforeEach(() => {
    registry = EngineRegistry.getInstance();
  });

  it('registers and retrieves an engine', () => {
    const engine = new MockPdfEngine();
    if (!registry.get(engine.id)) {
      registry.register(engine);
    }
    expect(registry.get(engine.id)).toBeDefined();
    expect(registry.get(engine.id)?.name).toBe('Mock PDF Engine');
  });

  it('prevents registering an engine with duplicate ID', () => {
    const engine = new MockPdfEngine();
    expect(() => registry.register(engine)).toThrowError(/already registered/);
  });

  it('matches appropriate engine for source and target format', () => {
    const matched = registry.findEngineFor('pdf', 'docx');
    expect(matched).toBeDefined();
    expect(matched?.id).toBe('mock-pdf-engine');

    const unmatched = registry.findEngineFor('mp4', 'docx');
    expect(unmatched).toBeUndefined();
  });
});
