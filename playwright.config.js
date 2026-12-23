// The game's test suite: `npm test` runs it all, `npm run test:smoke` the
// quick check (every level loads, you can move, shoot and get hit).
// One shared preview server serves the built game (run `npm run build` first).
import { defineConfig } from '@playwright/test';

const PORT = 4173;
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  // Each game page takes 2-3 GB in headless Chromium: 2 at a time fits a
  // 16 GB machine. With no graphics card the processor draws every frame,
  // so on GitHub's slower machines two pages at once starve each other (the
  // game's time falls behind and clicks wait on the page). There each machine
  // runs one test at a time, and the suite is split across 4 machines instead.
  workers: CI ? 1 : 2,
  // Retries are per file: only the timing-sensitive ones ask for one (see tests/README.md).
  retries: 0,
  timeout: 120_000,
  // GitHub's machines are slower than a laptop: give state checks longer there.
  expect: { timeout: CI ? 20_000 : 10_000 },
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/3D-game-builder/`,
    viewport: { width: 1100, height: 650 },
    trace: 'off',
    launchOptions: { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/3D-game-builder/`,
    reuseExistingServer: !CI,
    timeout: 60_000,
  },
});
