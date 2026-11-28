import fs from 'fs';
import path from 'path';

export interface DetectedFormat {
  extension: string;
  mimeType: string;
  category: 'document' | 'image' | 'video' | 'audio' | 'archive' | 'code' | 'unknown';
}

const EXTENSION_MAP: Record<string, { mimeType: string; category: DetectedFormat['category'] }> = {
  // Documents
  pdf: { mimeType: 'application/pdf', category: 'document' },
  docx: { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', category: 'document' },
  doc: { mimeType: 'application/msword', category: 'document' },
  xlsx: { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', category: 'document' },
  xls: { mimeType: 'application/vnd.ms-excel', category: 'document' },
  pptx: { mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', category: 'document' },
  ppt: { mimeType: 'application/vnd.ms-powerpoint', category: 'document' },
  txt: { mimeType: 'text/plain', category: 'document' },
  md: { mimeType: 'text/markdown', category: 'document' },
  html: { mimeType: 'text/html', category: 'document' },
  csv: { mimeType: 'text/csv', category: 'document' },

  // Images
  jpg: { mimeType: 'image/jpeg', category: 'image' },
  jpeg: { mimeType: 'image/jpeg', category: 'image' },
  png: { mimeType: 'image/png', category: 'image' },
  webp: { mimeType: 'image/webp', category: 'image' },
  gif: { mimeType: 'image/gif', category: 'image' },
  bmp: { mimeType: 'image/bmp', category: 'image' },
  svg: { mimeType: 'image/svg+xml', category: 'image' },
  ico: { mimeType: 'image/x-icon', category: 'image' },
  tiff: { mimeType: 'image/tiff', category: 'image' },

  // Audio
  mp3: { mimeType: 'audio/mpeg', category: 'audio' },
  wav: { mimeType: 'audio/wav', category: 'audio' },
  flac: { mimeType: 'audio/flac', category: 'audio' },
  aac: { mimeType: 'audio/aac', category: 'audio' },
  ogg: { mimeType: 'audio/ogg', category: 'audio' },
  m4a: { mimeType: 'audio/mp4', category: 'audio' },

  // Video
  mp4: { mimeType: 'video/mp4', category: 'video' },
  mkv: { mimeType: 'video/x-matroska', category: 'video' },
  avi: { mimeType: 'video/x-msvideo', category: 'video' },
  webm: { mimeType: 'video/webm', category: 'video' },
  mov: { mimeType: 'video/quicktime', category: 'video' },

  // Archives
  zip: { mimeType: 'application/zip', category: 'archive' },
  tar: { mimeType: 'application/x-tar', category: 'archive' },
  gz: { mimeType: 'application/gzip', category: 'archive' },
  '7z': { mimeType: 'application/x-7z-compressed', category: 'archive' },
  rar: { mimeType: 'application/vnd.rar', category: 'archive' },

  // Code
  json: { mimeType: 'application/json', category: 'code' },
  xml: { mimeType: 'application/xml', category: 'code' },
  yaml: { mimeType: 'text/yaml', category: 'code' },
  yml: { mimeType: 'text/yaml', category: 'code' },
  js: { mimeType: 'application/javascript', category: 'code' },
  ts: { mimeType: 'application/typescript', category: 'code' },
  py: { mimeType: 'text/x-python', category: 'code' }
};

export class FormatDetector {
  public static detectByPath(filePath: string): DetectedFormat {
    const ext = path.extname(filePath).replace('.', '').toLowerCase();
    const mapped = EXTENSION_MAP[ext];
    if (mapped) {
      return { extension: ext, mimeType: mapped.mimeType, category: mapped.category };
    }
    return { extension: ext || 'bin', mimeType: 'application/octet-stream', category: 'unknown' };
  }

  public static async detectByHeader(filePath: string): Promise<DetectedFormat> {
    try {
      const buffer = Buffer.alloc(16);
      const fd = await fs.promises.open(filePath, 'r');
      await fd.read(buffer, 0, 16, 0);
      await fd.close();

      // Magic byte checks
      if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
        return { extension: 'pdf', mimeType: 'application/pdf', category: 'document' };
      }
      if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
        return { extension: 'png', mimeType: 'image/png', category: 'image' };
      }
      if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { extension: 'jpg', mimeType: 'image/jpeg', category: 'image' };
      }
      if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
        // Zip container (could be docx, xlsx, pptx or zip)
        const byExt = FormatDetector.detectByPath(filePath);
        if (['docx', 'xlsx', 'pptx', 'zip'].includes(byExt.extension)) {
          return byExt;
        }
        return { extension: 'zip', mimeType: 'application/zip', category: 'archive' };
      }
    } catch {
      // Fallback to path extension on read error
    }
    return FormatDetector.detectByPath(filePath);
  }
}
