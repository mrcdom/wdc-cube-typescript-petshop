/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list over the search side (Orama in the browser, built in the background): the search, the facets,
 * the suggestions, the order by the unit's stock — and a write the index follows.
 */
import { expect, test } from './support/fixtures';
import { columnTexts, dataRows, settled, trailingCount } from './support/grid';

// the grid's columns: the photo, SKU, product, category, supplier, price, stock, status
const PRODUCT = 2;
const STOCK = 6;

test.beforeEach(async ({ app }) => {
  await app.signIn();
  await app.searchReady();
  await app.section('products');
});

test('a search narrows the list to the products that match it', async ({ app, page, texts }) => {
  const { t } = texts;
  const table = app.main.getByRole('table', { name: t('products.title') });
  await page.getByRole('combobox', { name: t('products.list.search') }).fill('Latido');
  await page.keyboard.press('Enter');
  await expect(app.main.getByRole('button', { name: t('products.list.removeFilter', { label: '“Latido”' }) })).toBeVisible();
  await expect.poll(() => app.total()).toBeLessThan(5000);
  await settled(table);
  expect(await app.total()).toBeGreaterThan(0);
  for (const name of await columnTexts(table, PRODUCT)) expect(name).toMatch(/latido/i);
});

test('a tag applied: the list total and the category counts agree with its count', async ({ app, texts }) => {
  const { t } = texts;
  const side = app.main.getByRole('complementary');
  const tag = side.getByRole('button', { name: /^#/ }).first();
  const count = trailingCount(texts, await tag.innerText());
  await tag.click();
  await expect(tag).toHaveAttribute('aria-pressed', 'true');
  await expect(app.subtitle).toContainText(texts.count('products.count', count));
  await expect(app.main.getByRole('navigation', { name: t('components.ui.pagination') })).toContainText(texts.number(count));
  // every product sits under one top-level category: their counts add up to the list's total
  await expect
    .poll(async () => {
      const top = await side.getByRole('tree').locator('xpath=./li[@role="treeitem"]').all();
      const names = await Promise.all(top.map(async (item) => (await item.getByRole('button').last().innerText()).replace(/\s+/g, ' ')));
      return names.reduce((sum, name) => sum + trailingCount(texts, name), 0);
    })
    .toBe(count);
  await expect(side.getByRole('button', { name: t('products.list.allCategories') })).toContainText(texts.number(count));
});

test('a suggestion chosen with the keyboard filters by its exact value: the list holds its count', async ({ app, page, texts }) => {
  const { t } = texts;
  const box = page.getByRole('combobox', { name: t('products.list.search') });
  await box.pressSequentially('lati');
  const list = page.getByRole('listbox', { name: t('products.list.suggestions') });
  await expect(list).toBeVisible();
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  const options = list.getByRole('option');
  await expect(options.nth(1)).toBeVisible();

  await box.press('ArrowDown');
  await box.press('ArrowDown');
  const second = options.nth(1);
  await expect(second).toHaveAttribute('aria-selected', 'true');
  await expect(box).toHaveAttribute('aria-activedescendant', (await second.getAttribute('id'))!);
  // the option shows the value, then its kind and count
  const shown = await second.locator('.product-search-value').innerText();
  const kind = await second.locator('.product-search-kind').innerText();
  const count = Number((await second.locator('.product-search-count').innerText()).replace(/\D/g, ''));
  expect(count).toBeGreaterThan(0);

  await box.press('Enter');
  await expect(list).toBeHidden();
  await expect(box).toHaveValue(shown);
  // applied as the exact name (or SKU): its chip, and the list holds exactly the suggestion's count, every row of it
  const label = kind === t('products.list.suggestionSku') ? t('products.list.skuFilter', { value: shown }) : t('products.list.nameFilter', { value: shown });
  await expect(app.main.getByRole('button', { name: t('products.list.removeFilter', { label }) })).toBeVisible();
  await expect(app.subtitle).toContainText(texts.count('products.count', count));
  await expect.poll(() => app.total()).toBe(count);
  const table = app.main.getByRole('table', { name: t('products.title') });
  await settled(table);
  await expect(dataRows(table)).toHaveCount(Math.min(count, 25));
  await expect(dataRows(table).getByRole('cell', { name: shown, exact: true })).toHaveCount(Math.min(count, 25));
});

test('the stock column is the unit’s, and the list sorts by it', async ({ app, page, texts }) => {
  const { t } = texts;
  // another unit: the stock shown and sorted is that unit's
  await page
    .getByRole('banner')
    .getByRole('button', { name: new RegExp(`^${t('shell.unit')} `) })
    .click();
  await page.getByRole('option', { name: /^Campinas/ }).click();
  await expect(app.subtitle).toContainText(t('products.list.unitStock', { name: 'Campinas' }).trim());

  const table = app.main.getByRole('table', { name: t('products.title') });
  const stockHeader = table.getByRole('columnheader', { name: t('products.col.stock') });
  const stocks = async () => (await columnTexts(table, STOCK)).map((text) => texts.parseNumber(text));
  const sorted = (values: number[], desc: boolean) => values.every((value, i) => i === 0 || (desc ? values[i - 1]! >= value : values[i - 1]! <= value));

  await stockHeader.getByRole('button').click();
  await expect(stockHeader).toHaveAttribute('aria-sort', 'ascending');
  await expect.poll(async () => (await settled(table), sorted(await stocks(), false))).toBe(true);

  await stockHeader.getByRole('button').click();
  await expect(stockHeader).toHaveAttribute('aria-sort', 'descending');
  await expect.poll(async () => (await settled(table), sorted(await stocks(), true))).toBe(true);
  const [top] = await stocks();
  expect(top).toBeGreaterThan(0);

  // the record agrees: the first product's stock at Campinas is the one the list showed
  await dataRows(table).first().click();
  await app.main.getByRole('tab', { name: t('products.detail.tabs.stock') }).click();
  const levels = app.main.getByRole('table', { name: t('products.detail.levels') });
  await expect(dataRows(levels).filter({ hasText: 'Campinas' }).getByRole('cell').nth(1)).toHaveText(texts.number(top!));
});

test('a product renamed is found by its new name', async ({ app, page, texts }) => {
  const { t } = texts;
  const table = app.main.getByRole('table', { name: t('products.title') });
  await settled(table);
  const row = dataRows(table).first();
  const oldName = (await row.getByRole('cell').nth(PRODUCT).innerText()).trim();
  await row.click();
  await expect(app.title).toHaveText(oldName);

  const newName = 'Zebrafish Party Pack E2E';
  const name = app.main.getByRole('textbox', { name: t('products.detail.name') });
  // the record loaded (the form is busy until then: what is typed before it arrives is overwritten)
  await expect(name.locator('xpath=ancestor::*[@aria-busy][1]')).toHaveAttribute('aria-busy', 'false');
  await expect(name).toHaveValue(oldName);
  await name.fill(newName);
  await app.main.getByRole('button', { name: t('products.detail.save') }).click();
  await expect(page.getByText(t('products.detail.saved'))).toBeVisible();
  await expect(app.title).toHaveText(newName);

  await app.main.getByRole('button', { name: t('products.detail.back') }).click();
  const box = page.getByRole('combobox', { name: t('products.list.search') });
  await box.fill('Zebrafish Party');
  await box.press('Enter');
  await expect(app.subtitle).toContainText(texts.count('products.count', 1));
  await expect(dataRows(table)).toHaveCount(1);
  await expect(dataRows(table).first().getByRole('cell').nth(PRODUCT)).toHaveText(newName);

  // and the old name no longer finds it
  await box.fill(oldName);
  await box.press('Enter');
  await settled(table);
  await expect(dataRows(table).getByRole('cell', { name: newName, exact: true })).toHaveCount(0);
});
