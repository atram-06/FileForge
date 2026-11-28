import { describe, it, expect } from 'vitest';
import { ArchiveEngine } from '../../engines/archives';

describe('ArchiveEngine', () => {
  const engine = new ArchiveEngine();

  it('declares correct archive metadata', () => {
    expect(engine.id).toBe('archive-studio-engine');
    expect(engine.name).toBe('Archive Studio Engine');
    expect(engine.category).toBe('archives');
  });

  it('supports zip and tar creation from any files', () => {
    expect(engine.canConvert('pdf', 'zip')).toBe(true);
    expect(engine.canConvert('docx', 'tar')).toBe(true);
    expect(engine.canConvert('png', 'zip')).toBe(true);
  });

  it('supports extraction from archive containers', () => {
    expect(engine.canConvert('zip', 'extracted-dir')).toBe(true);
    expect(engine.canConvert('tar', 'extract')).toBe(true);
    expect(engine.canConvert('gz', 'folder')).toBe(true);
  });

  it('rejects invalid actions', () => {
    expect(engine.canConvert('zip', 'mp4')).toBe(false);
    expect(engine.canConvert('tar', 'docx')).toBe(false);
  });
});
