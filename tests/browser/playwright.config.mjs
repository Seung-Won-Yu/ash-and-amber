import { defineConfig } from '@playwright/test';

// Every machine tests with Playwright's own Chromium: npx playwright install chromium
// ASH_QA_URL points the run at a server that is already up; ASH_QA_WORKERS splits it.
const baseURL = process.env.ASH_QA_URL ?? 'http://127.0.0.1:5173';
const workers = Number(process.env.ASH_QA_WORKERS ?? 1);

export default defineConfig({
  testDir: '.',
  testIgnore: '*fullrun.spec.mjs', // Whole five-minute runs have their own configs.
  timeout: 30_000,
  workers,
  fullyParallel: true, // Also what lets --shard divide a file.
  reporter: 'list',
  use: {
    baseURL,
    ...(process.env.ASH_QA_SOFTWARE === '1' ? {
      launchOptions: { args: ['--disable-gpu', '--disable-accelerated-2d-canvas'] }
    } : {}),
    headless: true,
    viewport: { width: 1280, height: 720 },
    screenshot: 'only-on-failure'
  },
  ...(process.env.ASH_QA_URL ? {} : { webServer: {
    command: 'npm run dev -- --host 127.0.0.1',
    url: baseURL,
    reuseExistingServer: true
  } })
});
