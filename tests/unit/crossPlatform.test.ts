import { describe, it, expect } from 'vitest';
import { getPythonExecutable } from '../../engines/base';

describe('v2.0.0 Cross-Platform Foundation', () => {
  it('selects platform-appropriate Python executable candidates cleanly', () => {
    expect(getPythonExecutable('win32')).toBe('python');
    expect(getPythonExecutable('darwin')).toBe('python3');
    expect(getPythonExecutable('linux')).toBe('python3');
  });
});
