/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe (WCAG 2.1 A and AA), in each theme, on the dialogs the other checks do not open: the forgotten password, a new
 * owner, an owner's new pet (a page) and the owner's deletion, the product import, the category editor (a page), and
 * the point of sale's card payment (its installments list open) through to the receipt.
 */
import { expect, test } from './support/fixtures';
import { expectAccessible, inEachTheme } from './support/axe';
import { dataRows, settled } from './support/grid';

inEachTheme(() => {
  test('the forgotten password', async ({ app, page, texts }) => {
    await app.open();
    await page.getByRole('button', { name: texts.t('account.forgot') }).click();
    await expect(page.getByText(texts.t('account.forgotSubtitle'))).toBeVisible();
    await expectAccessible(page);
  });

  test.describe('signed in', () => {
    test.beforeEach(async ({ app }) => {
      await app.signIn();
    });

    test('owners: a new one, a new pet and a deletion', async ({ app, page, texts }) => {
      const { t } = texts;
      await app.section('customers', t('customers.title'));
      await app.main.getByRole('button', { name: t('customers.list.new') }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('textbox').first()).toBeVisible();
      await expectAccessible(page);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      const table = app.main.getByRole('table', { name: t('customers.list.gridAria') });
      await settled(table);
      await dataRows(table).first().click();
      await app.main.getByRole('tab', { name: t('customers.detail.tabs.pets') }).click();
      // the new pet is a page of its own; back, the owner's record
      await app.main.getByRole('button', { name: t('customers.petsTab.newPet') }).click();
      await expect(app.title).toHaveText(t('pets.record.newPet'));
      await expectAccessible(page);
      await page.goBack();
      await expect(app.main.getByRole('button', { name: t('customers.detail.delete') })).toBeVisible();

      await app.main.getByRole('button', { name: t('customers.detail.delete') }).click();
      await expect(page.getByRole('dialog', { name: t('customers.delete.title') })).toBeVisible();
      await expectAccessible(page);
    });

    test('products: the import and the category editor', async ({ app, page, texts }) => {
      const { t } = texts;
      await app.section('products');
      await settled(app.main.getByRole('table', { name: t('products.title') }));
      await app.main.getByRole('button', { name: t('products.list.import') }).click();
      const dialog = page.getByRole('dialog', { name: t('products.import.title') });
      await expect(dialog).toBeVisible();
      await expectAccessible(page);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();

      await app.main.getByRole('button', { name: t('products.list.categories'), exact: true }).click();
      await expect(app.title).toHaveText(t('products.categories.title'));
      await expect(app.main.getByRole('tree')).toBeVisible();
      await expectAccessible(page);
    });

    test('point of sale: a card payment, its installments, the receipt', async ({ app, page, texts }) => {
      const { t } = texts;
      // payments need the day's cash register open
      await app.section('cash');
      await app.main.getByRole('button', { name: t('cash.openRegister') }).click();
      await expect(app.main.getByText(t('cash.status.open'), { exact: true })).toBeVisible();
      await app.section('pos');
      await app.main.getByRole('button', { name: /^Standard bath/ }).click();
      await app.main.getByRole('button', { name: t('pos.checkout') }).click();
      const payment = page.getByRole('dialog', { name: t('pos.payment.title') });
      await payment.getByText(t('sales.method.credit'), { exact: true }).click();
      const installments = payment.getByRole('button', { name: new RegExp(t('pos.payment.installments')) });
      await expect(async () => {
        await installments.click();
        await expect(payment.getByRole('listbox')).toBeVisible({ timeout: 1_000 });
      }).toPass();
      await expectAccessible(page);
      await page.keyboard.press('Escape');

      await payment.getByRole('button', { name: t('pos.payment.confirm') }).click();
      const receipt = page.getByRole('dialog', { name: texts.startingWith('pos.receipt.titleOf', { id: '' }) });
      await expect(receipt.getByRole('button', { name: t('pos.receipt.print') })).toBeEnabled();
      await expectAccessible(page);
    });
  });
});
