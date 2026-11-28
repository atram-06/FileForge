import { describe, it, expect } from 'vitest';
import { formatFileSize, getFileExtension, sanitizePath, generateJobId } from '../../src/shared/utils';

describe('Shared Utilities', () => {
  it('formats file sizes accurately', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512.0 B');
    expect(formatFileSize(1024)).toBe('1.0 KB');
    expect(formatFileSize(1024 * 1024 * 5.5)).toBe('5.5 MB');
    expect(formatFileSize(1024 * 1024 * 1024 * 2)).toBe('2.0 GB');
  });

  it('extracts lower-cased file extensions safely', () => {
    expect(getFileExtension('document.PDF')).toBe('pdf');
    expect(getFileExtension('my.archive.tar.gz')).toBe('gz');
    expect(getFileExtension('noextension')).toBe('');
  });

  it('sanitizes paths preventing null-byte attacks', () => {
    expect(sanitizePath('C:\\test\\file\0.txt')).toBe('C:\\test\\file.txt');
    expect(sanitizePath('  D:\\data\\docs  ')).toBe('D:\\data\\docs');
  });

  it('generates unique job IDs with job prefix', () => {
    const id1 = generateJobId();
    const id2 = generateJobId();
    expect(id1.startsWith('job_')).toBe(true);
    expect(id1).not.toBe(id2);
  });
});
