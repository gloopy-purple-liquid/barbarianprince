import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Saves replay the player's choices, so they only fit the exact rules and data they were made with.
const hash = createHash('sha256');
for (const f of globSync(['src/engine/**/*.ts', 'data/**/*.json']).sort()) hash.update(f).update(readFileSync(f));

// Whoever shows a preview of a shared link wants the full address of its picture.
const site = process.env.SITE_URL ?? 'https://barbarianprince.purple-liquid.com';

export default defineConfig({
  base: './',
  plugins: [{ name: 'site-address', transformIndexHtml: { order: 'pre', handler: html => html.replaceAll('%SITE%', site.replace(/\/*$/, '/')) } }],
  define: { __ENGINE_VERSION__: JSON.stringify(hash.digest('hex').slice(0, 12)) },
  test: { include: ['tests/{data,engine,ui}/**/*.test.ts'] },
});
