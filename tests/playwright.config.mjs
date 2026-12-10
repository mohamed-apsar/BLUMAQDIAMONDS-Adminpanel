import { defineConfig } from '@playwright/test';
import { fixtureOrigin } from './server.mjs';

export default defineConfig({
  testDir: '.',
  testMatch: 'foundation.spec.mjs',
  outputDir: '../../coverage/admin-phase4-2/results',
  workers: 1,
  globalSetup: './server.mjs',
  use: {
    baseURL: fixtureOrigin,
    launchOptions: { executablePath: process.env.ADMIN_TEST_CHROME || undefined },
  },
});
