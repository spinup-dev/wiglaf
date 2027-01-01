import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** A small app with nothing of its own. It shows one part, one movement or one page that a package holds out in its drawn.tsx. */
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwind()],
  server: { port: 4180, strictPort: true, fs: { allow: ['../../..'] } },
  preview: { port: 4180, strictPort: true },
  build: { outDir: '../../../test-results/stage', emptyOutDir: true, chunkSizeWarningLimit: 5000, minify: false },
});
