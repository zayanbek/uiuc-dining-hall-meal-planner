// Browser tests (npm run test:e2e): the app at iPhone size, in a fresh browser, as a first-time classmate.
// Unit tests are *.test.ts and run with Vitest; browser tests are *.e2e.ts so the two never pick up each other's.

import { defineConfig } from '@playwright/test'

const PORT = 5299

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // An iPhone 13's screen, with Chromium's own user agent so the iPhone-only "Add to home screen" card stays away.
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
})
