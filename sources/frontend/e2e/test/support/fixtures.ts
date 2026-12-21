/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The tests' fixtures: the build of the project (`served` or `disk`, playwright.config.ts), the texts of the
 * context's language and the application driven through them. A test fails on any uncaught error in the page.
 */
import { test as base, expect } from '@playwright/test';
import { App, type Build } from './app';
import { DISK_URL, SERVED_URL_VAR } from './builds';
import { Texts } from './texts';

/** The project's option: which build it opens. */
export interface BuildOptions {
  build: Build;
}

interface Fixtures {
  texts: Texts;
  app: App;
}

export const test = base.extend<Fixtures & BuildOptions>({
  build: ['served', { option: true }],

  texts: async ({ locale }, use) => {
    await use(new Texts(locale ?? 'en-US'));
  },

  app: async ({ page, build, texts }, use) => {
    const served = process.env[SERVED_URL_VAR];
    if (build === 'served' && !served) throw new Error(`${SERVED_URL_VAR} is not set: the global setup serves the build`);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
    // E2E_NOW (`2026-12-20T11:30`, the machine's local time): the page's clock starts there, to run the suite as on that
    // day (with a build anchored on the same day; see docs/e2e.md). The disk build only: the served one's API runs in the
    // service worker, which keeps the real clock.
    const now = process.env['E2E_NOW'];
    if (now) await page.clock.install({ time: new Date(now) });
    await use(new App(page, build, texts, build === 'served' ? served! : DISK_URL));
    expect(errors, 'uncaught errors in the page').toEqual([]);
  },
});

export { expect };
