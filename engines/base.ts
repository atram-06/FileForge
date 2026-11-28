import path from 'path';
import fs from 'fs';
import { EngineInfo, FileItem } from '../src/shared/types';

export function getEngineWorkerPath(subpath: string): string {
  const fromCwd = path.resolve(process.cwd(), subpath);
  if (fs.existsSync(fromCwd)) return fromCwd;
  const fromDir = path.resolve(__dirname, '../../', subpath);
  if (fs.existsSync(fromDir)) return fromDir;
  return fromCwd;
}

export interface ConversionOptions {
  quality?: number;
  targetSizeKB?: number;
  preserveMetadata?: boolean;
  pageRange?: string;
  [key: string]: unknown;
}

export interface ConversionResult {
  success: boolean;
  outputPath?: string;
  outputSizeBytes?: number;
  durationMs: number;
  error?: string;
}

export type ProgressListener = (progress: number, stage: string) => void;

export interface IConversionEngine {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly supportedInputFormats: readonly string[];
  readonly supportedOutputFormats: readonly string[];

  checkDependencies(): Promise<{
    available: boolean;
    status: 'ready' | 'missing' | 'optional_missing';
    message?: string;
    version?: string;
  }>;

  canConvert(sourceFormat: string, targetFormat: string): boolean;

  convert(
    inputFile: FileItem,
    targetFormat: string,
    options?: ConversionOptions,
    onProgress?: ProgressListener
  ): Promise<ConversionResult>;

  getInfo(): Promise<EngineInfo>;
}
