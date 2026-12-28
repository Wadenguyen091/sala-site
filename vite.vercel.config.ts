import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/postcss';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  css: { postcss: { plugins: [tailwindcss()] } },
  build: {
    outDir: 'outputs/vercel-site',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'first-paint', test: /home-first-paint\.ts$/ },
            { name: 'scene-previews', test: /home-scene-previews\.ts$/ },
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
  },
});
