/**
 * Runs an Astro command on the sample gallery instead of your own, for example
 * `node scripts/demo.mjs dev`. Tests use it too, so they need no accounts.
 */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const astro = path.join(
  path.dirname(createRequire(import.meta.url).resolve('astro/package.json')),
  'bin/astro.mjs',
);
const { status } = spawnSync(process.execPath, [astro, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, GALLERY_CONFIG: 'gallery.config.example.ts' },
});
process.exit(status ?? 1);
