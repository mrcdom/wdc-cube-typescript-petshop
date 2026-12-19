/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The dashboard and the reports (over SQL in the browser): every card and every tab opens, and the Best sellers tab
 * adds up.
 */
import { expect, test } from './support/fixtures';
import { dataRows } from './support/grid';

const CARDS = ['schedule', 'sales', 'goals', 'campaigns', 'products', 'alerts'] as const;
const TABS = ['sales', 'units', 'services', 'pets', 'catalog', 'top', 'stock', 'referrals', 'basket'] as const;

test.beforeEach(async ({ app }) => {
  await app.signIn();
});

test('the dashboard shows each of its cards', async ({ app, texts }) => {
  const { t } = texts;
  for (const card of CARDS) await expect(app.main.getByRole('heading', { level: 2, name: t(`dashboard.cards.${card}`) })).toBeVisible();
  // the best sellers of the period, each a button to the product
  const best = app.main.getByRole('heading', { level: 2, name: t('dashboard.cards.products') }).locator('xpath=ancestor::section[1]');
  await expect(best.getByRole('button', { name: /\S/ }).nth(3)).toBeVisible();
  await expect(app.main.getByRole('alert')).toHaveCount(0);
});

test('each report tab opens with its content', async ({ app, texts }) => {
  const { t } = texts;
  await app.section('reports');
  const tabs = app.main.getByRole('tablist', { name: t('reports.title') });
  for (const key of TABS) {
    const tab = tabs.getByRole('tab', { name: t(`reports.tabs.${key}`), exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(app.main.getByText(t('reports.loading'))).toHaveCount(0);
    await expect(app.main.getByRole('heading', { level: 2 }).first()).toBeVisible();
    await expect(app.main.getByRole('alert')).toHaveCount(0);
  }
});

test('Best sellers: the categories add up to the total, 100%', async ({ app, texts }) => {
  const { t } = texts;
  await app.section('reports');
  await app.main.getByRole('tab', { name: t('reports.tabs.top') }).click();
  const detail = app.main.getByRole('table');
  const rows = dataRows(detail);
  await expect(rows.nth(1)).toBeVisible();
  const cells = async (index: number) => (await rows.nth(index).getByRole('cell').allInnerTexts()).map((text) => text.trim());
  const [, totalText, share] = await cells(0);
  expect(share).toMatch(/^100\s?%$/);
  const cents = (money: string) => Number(money.replace(/[^\d]/g, ''));
  const count = await rows.count();
  let sum = 0;
  for (let i = 1; i < count; i++) sum += cents((await cells(i))[1]!);
  // the top-level rows are the categories (the tree starts with them open, their products folded)
  expect(sum).toBe(cents(totalText!));
});
