import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    // Rapier is a ~3.4 MB (1.3 MB gzip) WASM bundle, loaded lazily in its own chunk on purpose.
    chunkSizeWarningLimit: 3600,
    rolldownOptions: {
      output: {
        // Keep the heavy, rarely-changing engines in their own long-cached chunks.
        codeSplitting: {
          groups: [
            { name: 'rapier', test: /@dimforge/ },
            { name: 'pixi', test: /pixi\.js|@pixi/ },
            { name: 'react', test: /react|scheduler/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
