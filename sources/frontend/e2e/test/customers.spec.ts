/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The owners: the list over the search side, its panel's counts against the list's total, and a record.
 */
import { expect, test } from './support/fixtures';
import { columnTexts, dataRows, settled } from './support/grid';
import { choose, picker, pickerOptions } from './support/panels';

test.beforeEach(async ({ app }) => {
  await app.signIn();
  await app.searchReady();
  await app.section('customers', app.texts.t('customers.title'));
});

test('a status chosen: the list total and the stores’ counts agree with its count', async ({ app, page, texts }) => {
  const { t } = texts;
  const table = app.main.getByRole('table', { name: t('customers.list.gridAria') });
  const status = picker(app.main, t('customers.list.statusAria'));
  const count = await choose(page, status, t('customers.statuses.debtor'), texts);
  expect(count).toBeGreaterThan(0);
  await expect(app.subtitle).toHaveText(texts.count('customers.list.count', count));
  await settled(table);
  for (const situation of await columnTexts(table, 6)) expect(situation).toBe(t('customers.situations.debtor'));

  // each owner belongs to one store: under the status, the stores' counts add up to it
  const stores = picker(app.main, t('customers.list.unitAria'));
  // the panel's counts follow the list: “All stores (<the status' count>)” once they are the status'
  await expect(stores).toContainText(`(${texts.number(count)})`);
  const [all, ...each] = await pickerOptions(page, stores, texts);
  expect(all!.count).toBe(count);
  expect(each.reduce((sum, store) => sum + store.count, 0)).toBe(count);
});

test('a search finds the owners by name', async ({ app, texts }) => {
  const { t } = texts;
  const table = app.main.getByRole('table', { name: t('customers.list.gridAria') });
  const box = app.main.getByRole('searchbox', { name: t('customers.list.searchPlaceholder') });
  await box.fill('Gonçalves');
  await box.press('Enter');
  await expect.poll(() => app.total()).toBeLessThan(2400);
  await settled(table);
  const names = await columnTexts(table, 0);
  expect(names.length).toBeGreaterThan(0);
  for (const name of names) expect(name).toContain('Gonçalves');
});

test('a row opens the owner’s record, with its pets', async ({ app, texts }) => {
  const { t } = texts;
  const table = app.main.getByRole('table', { name: t('customers.list.gridAria') });
  await settled(table);
  const row = dataRows(table).first();
  const name = (await row.getByRole('cell').first().innerText()).trim();
  const pets = Number((await row.getByRole('cell').nth(5).innerText()).trim());
  await row.click();
  await expect(app.title).toHaveText(name);
  await expect(app.main.getByRole('textbox', { name: t('customers.form.fullName') })).toHaveValue(name);
  await app.main.getByRole('tab', { name: t('customers.detail.tabs.pets') }).click();
  await expect(app.main.getByRole('tab', { name: t('customers.detail.tabs.pets') })).toHaveAttribute('aria-selected', 'true');
  await expect(app.main.getByText(t('customers.petsTab.count', { count: pets }))).toBeVisible();
  await app.main.getByRole('button', { name: t('customers.detail.back') }).click();
  await expect(app.title).toHaveText(t('customers.title'));
});
