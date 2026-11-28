import { describe, it, expect } from 'vitest';
import { FormatDetector } from '../../engines/formatDetector';

describe('FormatDetector', () => {
  it('detects document formats by path extension', () => {
    expect(FormatDetector.detectByPath('sample.pdf').extension).toBe('pdf');
    expect(FormatDetector.detectByPath('report.docx').category).toBe('document');
    expect(FormatDetector.detectByPath('data.xlsx').extension).toBe('xlsx');
  });

  it('detects image formats by path extension', () => {
    expect(FormatDetector.detectByPath('photo.png').mimeType).toBe('image/png');
    expect(FormatDetector.detectByPath('banner.webp').category).toBe('image');
  });

  it('detects multimedia and developer formats', () => {
    expect(FormatDetector.detectByPath('audio.mp3').category).toBe('audio');
    expect(FormatDetector.detectByPath('clip.mp4').category).toBe('video');
    expect(FormatDetector.detectByPath('config.json').category).toBe('code');
  });

  it('falls back to unknown for unrecognized extensions', () => {
    const unknown = FormatDetector.detectByPath('archive.customxyz');
    expect(unknown.category).toBe('unknown');
    expect(unknown.extension).toBe('customxyz');
  });
});
