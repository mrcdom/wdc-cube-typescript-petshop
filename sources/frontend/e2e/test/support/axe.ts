/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe with the WCAG 2.1 A and AA rules, and the two themes every accessibility check runs in: the light one (the
 * default) and the dark one (the reader's preference, stored as the settings store it, before the page loads).
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const WCAG_21_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** The themes of the appearance (`settings/appearance`: `THEMES`, but the system's, which is one of these two). */
export const THEMES = ['light', 'dark'] as const;

/** The key of the stored appearance (`APPEARANCE_KEY`). */
const APPEARANCE_KEY = 'petshop:appearance';

/**
 * The violations on the page once it has settled (nothing `aria-busy`: a card or a grid still loading is drawn faded,
 * and no animation running: a dialog fading in is drawn faded too), one line per element: rule, impact, element, what
 * is wrong.
 */
export async function violations(page: Page): Promise<string[]> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
  const results = await new AxeBuilder({ page }).withTags(WCAG_21_AA).analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id} (${violation.impact}) ${node.target.join(' ')}: ${node.failureSummary?.replace(/\s+/g, ' ')}`),
  );
}

/** The page has no violation (the list of them is the failure's message). */
export async function expectAccessible(page: Page): Promise<void> {
  expect(await violations(page)).toEqual([]);
}

/** The checks of `body`, once per theme: each in a `<theme> theme` group, the page drawn in it. */
export function inEachTheme(body: () => void): void {
  for (const theme of THEMES) {
    test.describe(`${theme} theme`, () => {
      test.beforeEach(async ({ page }) => {
        // the reader's choice, as the settings store it (the light one is the default: nothing stored)
        if (theme !== 'light') {
          await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [APPEARANCE_KEY, JSON.stringify({ theme })]);
        }
      });

      test.afterEach(async ({ page }) => {
        // the screen checked was drawn in the theme
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      });

      body();
    });
  }
}
