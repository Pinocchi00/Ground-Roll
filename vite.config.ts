import { defineConfig } from 'vite';

// Tout est embarqué dans la page : elle doit s'ouvrir d'un bloc, sans autre fichier.
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 10_000_000, modulePreload: false, chunkSizeWarningLimit: 2000 },
  // Les tests jouent des carrières entières : une machine lente a le droit de prendre son temps.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
} as Parameters<typeof defineConfig>[0]);
