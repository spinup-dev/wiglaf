import { defineConfig, devices } from '@playwright/test';

const packet = process.env.PACKET;
const STAGE = 'tests/visual/stage/vite.config.ts';
/** The pictures, parts and movements of one packet, and its own .spec.ts files. PACKET names it. */
export default defineConfig({
  testDir: '..',
  testMatch: ['visual/*.spec.ts', ...(packet ? [`packets/${packet}/**/*.spec.ts`] : [])],
  outputDir: '../../test-results/browser',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  timeout: 90_000,
  reporter: [['list'], ['./lib/report.ts']],
  use: {
    ...devices['Desktop Chrome'],
    deviceScaleFactor: 1,
    launchOptions: { args: ['--font-render-hinting=none', '--force-color-profile=srgb', '--disable-lcd-text'] },
  },
  webServer: {
    command: `node_modules/.bin/vite build -c ${STAGE} && node_modules/.bin/vite preview -c ${STAGE}`,
    cwd: '../..',
    url: 'http://localhost:4180',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
