import { defineConfig, devices } from '@playwright/test';

const phone = devices['iPhone 15'];
const landscape = devices['iPhone 15 landscape'];
const baseURL = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:8787';
const chromiumExecutable = process.env.CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 30000,
  use: {
    baseURL,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(chromiumExecutable ? { launchOptions: { executablePath: chromiumExecutable } } : {})
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone-portrait', use: { ...phone, defaultBrowserType: 'chromium' } },
    { name: 'phone-landscape', use: { ...landscape, defaultBrowserType: 'chromium' } }
  ],
  ...(process.env.SMOKE_BASE_URL ? {} : {
    webServer: { command: 'node scripts/dev-http.mjs', url: baseURL }
  })
});
