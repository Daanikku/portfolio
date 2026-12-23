import { defineConfig, devices } from '@playwright/test';

// Not `pnpm dev`'s 4321: with that server open, the tests would run against it and not the build.
const PORT = 4331;
// Production build (no drafts) for the SEO tests, built into its own outDir.
const SEO_PORT = 4332;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /seo\.spec\.ts/ },
    {
      name: 'seo',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${SEO_PORT}` },
      testMatch: /seo\.spec\.ts/,
    },
  ],
  webServer: [
    {
      // --ignore-lock keeps Astro 7 preview in the foreground (non-TTY runs otherwise detach).
      command: `pnpm build && pnpm preview --port ${PORT} --ignore-lock`,
      port: PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      // Render the sample (draft) entries so the page tests have content.
      env: { PUBLIC_INCLUDE_DRAFTS: 'true' },
    },
    {
      command: `pnpm build --outDir dist-seo && pnpm preview --outDir dist-seo --port ${SEO_PORT} --ignore-lock`,
      port: SEO_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { PUBLIC_INCLUDE_DRAFTS: 'false' },
    },
  ],
});
