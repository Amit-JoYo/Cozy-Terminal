import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: { output: { manualChunks: (id: string) => id.includes('node_modules/phaser') ? 'phaser' : id.includes('@fluentui') || id.includes('@griffel') ? 'fluent' : id.includes('node_modules/react') ? 'react' : undefined } },
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
});
