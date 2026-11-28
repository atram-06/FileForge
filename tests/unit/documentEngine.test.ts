import { describe, it, expect } from 'vitest';
import { DocumentEngine } from '../../engines/documents';

describe('DocumentEngine', () => {
  const engine = new DocumentEngine();

  it('declares correct engine metadata', () => {
    expect(engine.id).toBe('document-studio-engine');
    expect(engine.name).toBe('Document Studio Engine');
    expect(engine.category).toBe('documents');
  });

  it('validates supported conversion matrix accurately', () => {
    // PDF to Word & TXT
    expect(engine.canConvert('pdf', 'docx')).toBe(true);
    expect(engine.canConvert('pdf', 'txt')).toBe(true);

    // DOCX to PDF
    expect(engine.canConvert('docx', 'pdf')).toBe(true);

    // TXT to PDF & DOCX
    expect(engine.canConvert('txt', 'pdf')).toBe(true);
    expect(engine.canConvert('txt', 'docx')).toBe(true);

    // Unsupported
    expect(engine.canConvert('pdf', 'mp4')).toBe(false);
    expect(engine.canConvert('docx', 'png')).toBe(false);
  });

  it('returns dependency readiness status', async () => {
    const status = await engine.checkDependencies();
    expect(status.available).toBe(true);
    expect(status.status).toBe('ready');
  });
});
