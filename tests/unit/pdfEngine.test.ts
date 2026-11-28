import { describe, it, expect } from 'vitest';
import { PdfEngine } from '../../engines/pdf';

describe('PdfEngine', () => {
  const engine = new PdfEngine();

  it('declares correct PDF Studio metadata', () => {
    expect(engine.id).toBe('pdf-studio-engine');
    expect(engine.name).toBe('PDF Studio Engine');
    expect(engine.category).toBe('pdf-tools');
  });

  it('supports comprehensive PDF operations', () => {
    expect(engine.canConvert('pdf', 'merge')).toBe(true);
    expect(engine.canConvert('pdf', 'split')).toBe(true);
    expect(engine.canConvert('pdf', 'compress')).toBe(true);
    expect(engine.canConvert('pdf', 'watermark')).toBe(true);
    expect(engine.canConvert('pdf', 'rotate')).toBe(true);
    expect(engine.canConvert('pdf', 'page-numbers')).toBe(true);
    expect(engine.canConvert('pdf', 'print-optimize')).toBe(true);
    expect(engine.canConvert('pdf', 'extracted-images')).toBe(true);
    expect(engine.canConvert('pdf', 'extracted-tables')).toBe(true);
    expect(engine.canConvert('pdf', 'xlsx')).toBe(true);
    expect(engine.canConvert('pdf', 'csv')).toBe(true);
  });

  it('supports spreadsheet to PDF compilation', () => {
    expect(engine.canConvert('xlsx', 'pdf')).toBe(true);
    expect(engine.canConvert('csv', 'pdf')).toBe(true);
  });

  it('rejects unsupported actions', () => {
    expect(engine.canConvert('mp4', 'merge')).toBe(false);
    expect(engine.canConvert('pdf', 'mp3')).toBe(false);
  });
});
