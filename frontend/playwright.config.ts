import { defineConfig, devices } from '@playwright/test';

// Smoke tests assume backend :3001 and frontend :5173 are already running.
// Start them yourself with `npm run dev` in each package before invoking tests.
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
