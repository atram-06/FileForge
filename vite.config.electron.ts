import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  build: {
    outDir: 'dist-electron',
    emptyOutDir: false,
    lib: {
      entry: {
        'main/index': path.resolve(__dirname, 'src/main/index.ts'),
        'preload/index': path.resolve(__dirname, 'src/preload/index.ts')
      },
      formats: ['cjs']
    },
    rollupOptions: {
      external: [
        'electron',
        'path',
        'fs',
        'fs/promises',
        'os',
        'child_process',
        'crypto',
        'events',
        'stream',
        'util',
        'url',
        'http',
        'https',
        'sql.js'
      ],
      output: {
        entryFileNames: '[name].cjs'
      }
    }
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'src/shared')
    }
  }
});
