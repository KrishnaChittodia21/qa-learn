// Builds the preview into build/ as one classic script + one stylesheet, so index.html opens straight from disk.
// `@pg` points at system-design-learn's playground engine, read-only (nothing there is changed).
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('.'),
  resolve: { alias: { '@pg': here('../../../system-design-learn/src/playground') } },
  build: {
    outDir: here('build'),
    emptyOutDir: true,
    lib: { entry: here('src/main.ts'), formats: ['iife'], name: 'QaPlaygroundPreview', fileName: () => 'preview.js', cssFileName: 'preview' },
  },
});
