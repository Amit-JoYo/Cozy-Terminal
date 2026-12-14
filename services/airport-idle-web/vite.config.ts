import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Lists the PNG/WebP files in public/art as art/manifest.json (served in dev, written into the build), so adding art needs no code or manifest edits. */
const artManifest = () => {
  const list = (root: string) => { const d = join(root, 'public', 'art'); return existsSync(d) ? readdirSync(d).filter(f => /\.(png|webp|jpe?g|svg)$/i.test(f)).sort() : []; };
  let root = process.cwd();
  return {
    name: 'art-manifest',
    configResolved(c: { root: string }) { root = c.root; },
    configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (b: string) => void }, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => { if (req.url?.split('?')[0].endsWith('/art/manifest.json')) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(list(root))); } else next(); });
    },
    writeBundle(opts: { dir?: string }) { const dir = join(opts.dir ?? join(root, 'dist'), 'art'); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'manifest.json'), JSON.stringify(list(root))); },
  };
};

export default defineConfig({
  base: './', // relative paths, so the build works under any GitHub Pages sub-path
  plugins: [react(), artManifest()],
  define: { __BUILD__: JSON.stringify({ sha: (process.env.GITHUB_SHA ?? 'dev').slice(0, 7), date: new Date().toISOString().slice(0, 10) }) },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: { output: { manualChunks: (id: string) => id.includes('node_modules/phaser') ? 'phaser' : id.includes('@fluentui') || id.includes('@griffel') ? 'fluent' : id.includes('node_modules/react') ? 'react' : undefined } },
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'], testTimeout: 60000 },
});
