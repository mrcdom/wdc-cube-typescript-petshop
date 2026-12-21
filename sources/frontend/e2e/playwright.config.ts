import { defineConfig, devices } from '@playwright/test';
import type { BuildOptions } from './test/support/fixtures';

const CI = !!process.env['CI'];

/**
 * The self-contained builds, as `pnpm build` leaves them (this project builds nothing): each spec runs on both, the
 * served one (`build/`, the API in the service worker, behind the static server of the global setup) and the disk one
 * (`build-disk/index.html` from `file://`, the API in the page).
 *
 * One worker: every test opens its own browser context, and with it its own database (the ready one copied into
 * IndexedDB) and its own search index built in the background — one browser at a time is what the machine takes, and
 * the tests never share state.
 */
export default defineConfig<BuildOptions>({
  testDir: './test',
  testMatch: '**/*.spec.ts',
  globalSetup: './test/support/global-setup.ts',
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  // none locally (a flaky test shows up as red); one on CI, where the report still marks a retried pass as flaky
  retries: CI ? 1 : 0,
  // the first screen of a context waits for the database to be copied and opened; a loaded runner is slower
  timeout: 60_000,
  expect: { timeout: 15_000 },
  // the HTML report (playwright-report/) holds the traces of the failures: CI uploads it
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    // the machine's own zone: the ready database is anchored on the day the build was made, the machine's local date, and
    // the browser's "today" has to be that day (a fixed zone puts it on the day before for some hours of every night)
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'served', use: { build: 'served' } },
    { name: 'disk', use: { build: 'disk' } },
  ],
});
