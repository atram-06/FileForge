import fs from 'fs';
import { sanitizePath } from '../../shared/utils';

/**
 * Deletes files ONLY when confirmed === true explicitly by the caller.
 */
export function deleteFilesConfirmed(
  paths: string[],
  confirmed: boolean
): { deletedCount: number; errors: string[] } {
  if (!confirmed) {
    throw new Error('Explicit user confirmation is required before deleting any file.');
  }

  let deletedCount = 0;
  const errors: string[] = [];
  for (const raw of paths) {
    const safePath = sanitizePath(raw);
    try {
      if (fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
        fs.unlinkSync(safePath);
        deletedCount++;
      }
    } catch (err: unknown) {
      errors.push(`${safePath}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { deletedCount, errors };
}
