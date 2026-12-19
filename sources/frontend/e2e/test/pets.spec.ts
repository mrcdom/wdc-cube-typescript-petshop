/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pets: the list over the search side, its panel's counts against the list's total, and a pet's record.
 */
import { expect, test } from './support/fixtures';
import { trailingCount } from './support/grid';
import { literal, picker, pickerOptions } from './support/panels';

test.beforeEach(async ({ app }) => {
  await app.signIn();
  await app.searchReady();
  await app.section('pets');
});

test('a size chosen: the list total and the species’ counts agree with its count', async ({ app, page, texts }) => {
  const { t } = texts;
  const sizes = app.main.getByRole('radiogroup', { name: t('pets.list.size') });
  const name = new RegExp(`^${literal(t('pets.sizes.S'))} \\(`);
  const small = sizes.getByRole('radio', { name });
  // the radio is drawn over by its own control: the user clicks its label
  const label = sizes.getByText(name);
  const count = trailingCount(texts, await label.innerText());
  await label.click();
  await expect(small).toBeChecked();
  await expect(app.subtitle).toHaveText(texts.count('pets.list.count', count));
  await expect(app.main.getByRole('navigation', { name: t('components.ui.pagination') })).toContainText(texts.number(count));

  // each pet is of one species: under the size, the species' counts add up to it
  const species = picker(app.main, t('pets.list.speciesAria'));
  // the panel's counts follow the list: “All species (<the size's count>)” once they are the size's
  await expect(species).toContainText(`(${texts.number(count)})`);
  const [all, ...each] = await pickerOptions(page, species, texts);
  expect(all!.count).toBe(count);
  expect(each.reduce((sum, species) => sum + species.count, 0)).toBe(count);
});

test('a search finds the pets by name, and a card opens the record', async ({ app, texts }) => {
  const { t } = texts;
  const box = app.main.getByRole('searchbox', { name: t('pets.list.searchPlaceholder') });
  await box.fill('Amora');
  await box.press('Enter');
  await expect.poll(() => app.total()).toBeLessThan(3600);
  const cards = app.main.getByRole('button', { name: /^Amora / });
  await expect(cards.first()).toBeVisible();

  await cards.first().click();
  await expect(app.title).toHaveText('Amora');
  const tabs = app.main.getByRole('tablist', { name: t('pets.record.tabsAria') });
  await expect(tabs.getByRole('tab', { name: t('pets.record.tabs.summary') })).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab', { name: t('pets.record.tabs.vaccines') }).click();
  await expect(tabs.getByRole('tab', { name: t('pets.record.tabs.vaccines') })).toHaveAttribute('aria-selected', 'true');
  await expect(app.main.getByRole('table')).toBeVisible();
});
