import { describe, it, expect } from 'vitest';
import { MediaEngine } from '../../engines/media';

describe('MediaEngine', () => {
  const engine = new MediaEngine();

  it('declares correct multimedia metadata', () => {
    expect(engine.id).toBe('media-studio-engine');
    expect(engine.name).toBe('Media Studio Engine');
    expect(engine.category).toBe('multimedia');
  });

  it('supports video and audio transcode capabilities', () => {
    expect(engine.canConvert('mp4', 'mkv')).toBe(true);
    expect(engine.canConvert('mp4', 'webm')).toBe(true);
    expect(engine.canConvert('mp4', 'gif')).toBe(true);
    expect(engine.canConvert('gif', 'mp4')).toBe(true);
    expect(engine.canConvert('mp4', 'mp3')).toBe(true);
    expect(engine.canConvert('wav', 'mp3')).toBe(true);
    expect(engine.canConvert('flac', 'wav')).toBe(true);
  });

  it('rejects unsupported text or document cross-conversions', () => {
    expect(engine.canConvert('pdf', 'mp4')).toBe(false);
    expect(engine.canConvert('docx', 'mp3')).toBe(false);
  });
});
