// The gun bench (`npm run gun-bench`): plays every gun in every setup to
// compare them. Not part of `npm test` (it's slow); see bench.spec.js.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../../playwright.config.js';

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: 'bench.spec.js',
  workers: Number(process.env.BENCH_WORKERS || 2), // each page takes 2-3 GB
  fullyParallel: true,
  retries: 0,
  timeout: 3_600_000,
  reporter: 'list',
  webServer: { ...base.webServer, cwd: fileURLToPath(new URL('../..', import.meta.url)) },
});
