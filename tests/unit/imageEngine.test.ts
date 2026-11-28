import { describe, it, expect } from 'vitest';
import { ImageEngine } from '../../engines/images';

describe('ImageEngine', () => {
  const engine = new ImageEngine();

  it('declares correct image engine metadata', () => {
    expect(engine.id).toBe('image-studio-engine');
    expect(engine.name).toBe('Image Studio Engine');
    expect(engine.category).toBe('images');
  });

  it('supports bidirectional image conversions', () => {
    expect(engine.canConvert('png', 'jpg')).toBe(true);
    expect(engine.canConvert('jpg', 'png')).toBe(true);
    expect(engine.canConvert('png', 'webp')).toBe(true);
    expect(engine.canConvert('webp', 'png')).toBe(true);
    expect(engine.canConvert('bmp', 'jpg')).toBe(true);
    expect(engine.canConvert('png', 'ico')).toBe(true);
  });

  it('supports PDF to images and images to PDF', () => {
    expect(engine.canConvert('pdf', 'png')).toBe(true);
    expect(engine.canConvert('pdf', 'jpg')).toBe(true);
    expect(engine.canConvert('png', 'pdf')).toBe(true);
    expect(engine.canConvert('jpg', 'pdf')).toBe(true);
  });

  it('rejects unsupported multimedia or code formats', () => {
    expect(engine.canConvert('mp4', 'png')).toBe(false);
    expect(engine.canConvert('json', 'jpg')).toBe(false);
  });
});
