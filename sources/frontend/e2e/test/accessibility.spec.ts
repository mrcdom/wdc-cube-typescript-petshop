/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe on each main screen, with the WCAG 2.1 A and AA rules: no violation — in each theme (the light one, the default,
 * and the dark one, the reader's preference stored as the settings store it, before the page loads).
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { settled } from './support/grid';

/** The themes of the appearance (`settings/appearance`: `THEMES`, but the system's, which is one of these two). */
const THEMES = ['light', 'dark'] as const;

/** The key of the stored appearance (`APPEARANCE_KEY`). */
const APPEARANCE_KEY = 'petshop:appearance';

const WCAG_21_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/**
 * The violations on the page once it has settled (nothing `aria-busy`: a card or a grid still loading is drawn faded),
 * one line per element: rule, impact, element, what is wrong.
 */
async function violations(page: Page): Promise<string[]> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  const results = await new AxeBuilder({ page }).withTags(WCAG_21_AA).analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id} (${violation.impact}) ${node.target.join(' ')}: ${node.failureSummary?.replace(/\s+/g, ' ')}`),
  );
}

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

    test('sign-in', async ({ app, page }) => {
      await app.open();
      expect(await violations(page)).toEqual([]);
    });

    test.describe('signed in', () => {
      test.beforeEach(async ({ app }) => {
        await app.signIn();
      });

      test('dashboard', async ({ app, page, texts }) => {
        await expect(app.main.getByRole('heading', { level: 2, name: texts.t('dashboard.cards.products') })).toBeVisible();
        await expect(app.main.getByRole('img', { name: new RegExp(texts.t('dashboard.sales.aria', { period: '.*', total: '.*' })) })).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });

      test('product list, with the suggestions open', async ({ app, page, texts }) => {
        const { t } = texts;
        await app.section('products');
        await settled(app.main.getByRole('table', { name: t('products.title') }));
        const box = page.getByRole('combobox', { name: t('products.list.search') });
        await box.pressSequentially('lati');
        await expect(page.getByRole('listbox', { name: t('products.list.suggestions') })).toBeVisible();
        await box.press('ArrowDown');
        await expect(box).toHaveAttribute('aria-activedescendant', /.+/);
        expect(await violations(page)).toEqual([]);
      });

      test('product record', async ({ app, page, texts }) => {
        const { t } = texts;
        await app.section('products');
        const table = app.main.getByRole('table', { name: t('products.title') });
        await settled(table);
        await table.getByRole('row').nth(1).click();
        const name = app.main.getByRole('textbox', { name: t('products.detail.name') });
        await expect(name.locator('xpath=ancestor::*[@aria-busy][1]')).toHaveAttribute('aria-busy', 'false');
        expect(await violations(page)).toEqual([]);
      });

      test('owners', async ({ app, page, texts }) => {
        await app.section('customers', texts.t('customers.title'));
        await settled(app.main.getByRole('table', { name: texts.t('customers.list.gridAria') }));
        expect(await violations(page)).toEqual([]);
      });

      test('owner record', async ({ app, page, texts }) => {
        const { t } = texts;
        await app.section('customers', t('customers.title'));
        const table = app.main.getByRole('table', { name: t('customers.list.gridAria') });
        await settled(table);
        await table.getByRole('row').nth(1).click();
        await expect(app.main.getByRole('textbox', { name: t('customers.form.fullName') })).not.toHaveValue('');
        expect(await violations(page)).toEqual([]);
      });

      test('pets', async ({ app, page, texts }) => {
        await app.section('pets');
        await expect(app.main.getByRole('navigation', { name: texts.t('components.ui.pagination') })).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });

      test('pet record', async ({ app, page, texts }) => {
        const { t } = texts;
        await app.section('pets');
        await app.main
          .getByRole('button', { name: /^Amora / })
          .first()
          .click();
        await expect(app.title).toHaveText('Amora');
        await expect(app.main.getByRole('img', { name: t('pets.summary.photoOf', { name: 'Amora' }) })).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });

      test('reports', async ({ app, page, texts }) => {
        const { t } = texts;
        await app.section('reports');
        await expect(app.main.getByRole('img', { name: new RegExp(t('reports.sales.byUnitAria', { total: '.*' })) })).toBeVisible();
        expect(await violations(page)).toEqual([]);
        await app.main.getByRole('tab', { name: t('reports.tabs.top') }).click();
        await expect(app.main.getByRole('table').getByRole('row').nth(2)).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });
    });
  });
}
