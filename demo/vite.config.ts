import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  base: './',
  resolve: {
    alias: [
      { find: 'any-map-search/style.css', replacement: path('../src/ui/style.css') },
      { find: 'any-map-search/react', replacement: path('../src/react/index.ts') },
      { find: /^any-map-search\/(\w+)$/, replacement: path('../src/maps/$1.ts') },
      { find: 'any-map-search', replacement: path('../src/index.ts') },
    ],
  },
  optimizeDeps: { exclude: ['maplibre-gl'] },
  worker: { format: 'es' },
  build: {
    outDir: '../demo-dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: [
        'index.html',
        'maplibre/index.html',
        'leaflet/index.html',
        'openlayers/index.html',
        'react/index.html',
        'form/index.html',
      ].map(path),
    },
  },
});
