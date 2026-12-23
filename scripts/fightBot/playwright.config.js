// The fight bot (`npm run fight-bot`): plays the main levels like an average
// player who misses a lot, to see how hard each level is. Not part of `npm test`
// (it's slow); see bot.spec.js for what it does and the settings.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../../playwright.config.js';

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: 'bot.spec.js',
  workers: 1,
  timeout: 600_000, // a run that hangs is dropped after 10 minutes
  reporter: 'list',
  // The preview server runs from the project folder.
  webServer: { ...base.webServer, cwd: fileURLToPath(new URL('../..', import.meta.url)) },
});
