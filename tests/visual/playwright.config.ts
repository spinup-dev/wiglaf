import { defineConfig, devices } from '@playwright/test';
import { STAGE } from './stage/port.ts';

const packet = process.env.PACKET;
const CONFIG = 'tests/visual/stage/vite.config.ts';
/** What page/ reads and holds is tried with this folder's own packet, and when no packet is named. */
const own = !packet || packet === 'F06' ? ['visual/page/*.spec.ts'] : [];
/** The pictures, parts and movements of one packet, and its own .spec.ts files. PACKET names it. */
export default defineConfig({
  testDir: '..',
  testMatch: ['visual/*.spec.ts', ...own, ...(packet ? [`packets/${packet}/**/*.spec.ts`] : [])],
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
    command: `node_modules/.bin/vite build -c ${CONFIG} && node_modules/.bin/vite preview -c ${CONFIG}`,
    cwd: '../..',
    url: STAGE,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
