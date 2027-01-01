import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = Number(process.env.PW_PORT || 5197);
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: join(tmpdir(), 'lifeos-playwright'),
  workers: 2,
  use: {
    baseURL, channel: process.env.PW_CHANNEL || 'chrome', serviceWorkers: 'block',
    timezoneId: 'Asia/Kolkata',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'touch', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ' + port + ' --strictPort',
    url: baseURL,
    env: {
      VITE_SUPABASE_URL: 'https://fixture.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'fixture',
      VITE_META_PIXEL_ID: 'test-only',
    },
    reuseExistingServer: false,
  },
});
