import { defineConfig, devices } from '@playwright/test';
import { env } from './support/env';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  globalSetup: './support/global-setup.ts',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : 4,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: isCI
    ? [['github'], ['list'], ['html', { open: 'never' }], ['junit', { outputFile: 'test-results/junit.xml' }]]
    : [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: env.baseUrl,
    httpCredentials: env.httpCredentials,
    extraHTTPHeaders: env.extraHeaders,
    // Stops slider autoplay and animations, so interactions are deterministic
    reducedMotion: 'reduce',
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    {
      // Must-pass checks on a desktop browser
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testIgnore: ['**/mobile/**', '**/audit/**'],
    },
    {
      // Every page again at phone size, plus the mobile menu and footer accordion
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: ['**/smoke/pages.spec.ts', '**/mobile/**'],
    },
    {
      // Content quality report (SEO, accessibility, external links): run separately, does not gate deploys
      name: 'audit',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      testMatch: ['**/audit/**'],
    },
  ],

  // CI: test a fresh production build of the rendering host in the parent folder (`npm run build` first)
  webServer: env.startServer
    ? {
        command: 'npm run next:start',
        cwd: '..',
        url: env.baseUrl,
        reuseExistingServer: !isCI,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'pipe',
      }
    : undefined,
});
