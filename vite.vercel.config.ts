import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/postcss';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The map is a standalone public page. Bundle its controls with the files
// that render them so the first view needs no separate icon requests.
function inlineMapIcons(outputDir: string) {
  const mapDir = join(outputDir, 'masterplan');
  const icons = /(?:\.\.\/)?assets\/map\/((?:tool-|legend-|view-switch-|popover-|unavailable-)[\w-]+\.svg|overview-sala-boundary\.svg|sala-pin-pattern\.webp|legend-symbols\.webp)/g;
  for (const file of ['js/app.js', 'css/style.css']) {
    const path = join(mapDir, file);
    const source = readFileSync(path, 'utf8');
    const bundled = source.replace(icons, (_, name: string) => {
      const mime = name.endsWith('.svg') ? 'image/svg+xml' : 'image/webp';
      const bytes = readFileSync(join(mapDir, 'assets/map', name));
      return `data:${mime};base64,${bytes.toString('base64')}`;
    });
    writeFileSync(path, bundled);
  }
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'sala-map-icons',
      apply: 'build',
      writeBundle({ dir }) {
        if (dir) inlineMapIcons(dir);
      },
    },
  ],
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
