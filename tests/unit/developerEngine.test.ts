import { describe, it, expect } from 'vitest';
import { DeveloperEngine } from '../../engines/developer';

describe('DeveloperEngine', () => {
  const engine = new DeveloperEngine();

  it('declares correct developer metadata', () => {
    expect(engine.id).toBe('developer-studio-engine');
    expect(engine.name).toBe('Developer Studio Engine');
    expect(engine.category).toBe('developer');
  });

  it('supports data format transformations', () => {
    expect(engine.canConvert('json', 'yaml')).toBe(true);
    expect(engine.canConvert('yaml', 'json')).toBe(true);
    expect(engine.canConvert('json', 'xml')).toBe(true);
    expect(engine.canConvert('xml', 'json')).toBe(true);
    expect(engine.canConvert('json', 'csv')).toBe(true);
    expect(engine.canConvert('csv', 'json')).toBe(true);
  });

  it('supports code to PDF export and checksums', () => {
    expect(engine.canConvert('js', 'pdf')).toBe(true);
    expect(engine.canConvert('py', 'pdf')).toBe(true);
    expect(engine.canConvert('ts', 'checksum')).toBe(true);
    expect(engine.canConvert('json', 'hash')).toBe(true);
  });

  it('rejects unsupported media formats', () => {
    expect(engine.canConvert('mp4', 'json')).toBe(false);
  });
});
