import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// `--mode fmea` builds the global page, `--mode panel` the CAPA issue panel.
// Each gets its own folder with an index.html, as Forge Custom UI resources require.
export default defineConfig(({ mode }) => ({
  root: resolve(__dirname, 'src', mode),
  base: './',
  plugins: [react()],
  build: { outDir: resolve(__dirname, 'dist', mode), emptyOutDir: true },
}));
