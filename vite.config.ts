import { defineConfig } from 'vite';

// Tout est embarqué dans la page : elle doit s'ouvrir d'un bloc, sans autre fichier.
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 10_000_000, modulePreload: false, chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);
