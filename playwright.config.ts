import { defineConfig } from '@playwright/test';

// @types/node is not installed; only `env` is needed for the channel override.
declare const process: { env: Record<string, string | undefined> };

// Uses the locally installed Google Chrome channel by default; no browser
// download is required. If Chrome is unavailable on a machine, switch
// `use.channel` to 'msedge' (Microsoft Edge) as the fallback.
export default defineConfig({
  testDir: './e2e',
  // Generous default so parallel local runs don't flake on CPU contention;
  // the Sprint win loops raise this further per test.
  timeout: 60_000,
  fullyParallel: true,
  // One worker at a time on this 4-core box: parallel Chrome instances plus the
  // animated full-viewport backdrop canvas starve each other enough (axe runs
  // and Sprint round drivers) to trip the per-test timeouts.
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    // System browser channel (no Playwright browser downloads). Chrome by
    // default; set PW_CHANNEL=msedge if Chrome is unavailable.
    channel: process.env.PW_CHANNEL || 'chrome',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
