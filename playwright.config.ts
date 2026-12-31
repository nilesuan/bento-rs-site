import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:8789';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  reporter: 'list',
  use: { baseURL, viewport: { width: 1360, height: 880 }, colorScheme: 'light' },
  webServer: {
    command: 'wrangler dev --local --ip 127.0.0.1 --port 8789 --no-show-interactive-dev-session',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    env: { WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
  }
});
