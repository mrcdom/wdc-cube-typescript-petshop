/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe (WCAG 2.1 A and AA) on the store's daily screens, in each theme, in the states a person meets them in: the cash
 * register opened, a movement, each closing step; the point of sale with a cart, its payment and the discard's
 * question; the sales, a sale's record and its receipt; the stock with its row menu, a movement and a count (its
 * category list open).
 */
import { expect, test } from './support/fixtures';
import { expectAccessible, inEachTheme } from './support/axe';
import { dataRows, settled } from './support/grid';

inEachTheme(() => {
  test.beforeEach(async ({ app }) => {
    await app.signIn();
  });

  test('cash register: opening, a movement, every closing step', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('cash');
    const open = app.main.getByRole('button', { name: t('cash.openRegister') });
    await expect(open).toBeEnabled();
    await expectAccessible(page);

    await open.click();
    await expect(app.main.getByText(t('cash.status.open'), { exact: true })).toBeVisible();
    await app.main.getByRole('button', { name: t('cash.movementButton') }).click();
    const movement = page.getByRole('dialog', { name: t('cash.withdrawal.title') });
    await movement.getByRole('textbox', { name: t('cash.withdrawal.amount') }).fill('10');
    await movement.getByRole('textbox', { name: t('cash.withdrawal.note') }).fill('Change for the morning');
    await expectAccessible(page);
    await movement.getByRole('button', { name: t('cash.withdrawal.save') }).click();
    await expect(movement).toBeHidden();
    await expect(app.main.getByRole('table', { name: t('cash.movements') }).getByText('Change for the morning')).toBeVisible();
    await expectAccessible(page);

    await app.main.getByRole('button', { name: t('cash.closeRegister') }).click();
    const closing = page.getByRole('dialog', { name: t('cash.closing.title') });
    await expect(closing.getByRole('list', { name: t('cash.closing.stepsLabel') })).toBeVisible();
    await expectAccessible(page);
    for (const step of ['stepCheck', 'stepDifference', 'stepConfirm'] as const) {
      // the box drawn over the input takes the click, as a person clicks it: on its label
      const acknowledge = closing.getByText(t('cash.closing.acknowledge'));
      if (await acknowledge.isVisible()) await acknowledge.click();
      await closing.getByRole('button', { name: t('cash.closing.next') }).click();
      await expect(closing.locator('[aria-current="step"]')).toContainText(t(`cash.closing.${step}`));
      await expectAccessible(page);
    }
  });

  test('point of sale: a cart and its payment', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('pos');
    await expectAccessible(page);
    await app.main.getByRole('button', { name: /^Standard bath/ }).click();
    const search = app.main.getByRole('searchbox', { name: t('pos.searchLabel') });
    await search.fill('latido');
    await app.main
      .getByRole('button', { name: t('pos.add') })
      .first()
      .click();
    const cart = app.main.getByRole('table', { name: t('pos.cart') });
    await expect(dataRows(cart)).toHaveCount(2);
    await expectAccessible(page);

    await app.main.getByRole('button', { name: t('pos.checkout') }).click();
    const payment = page.getByRole('dialog', { name: t('pos.payment.title') });
    await expect(payment.getByRole('button', { name: t('pos.payment.confirm') })).toBeVisible();
    await expectAccessible(page);
    await payment.getByRole('button', { name: t('pos.payment.back') }).click();
    await expect(payment).toBeHidden();

    // discarding asks first
    await app.main.getByRole('button', { name: t('pos.discard') }).click();
    await expect(page.getByRole('alertdialog', { name: t('pos.discardTitle') })).toBeVisible();
    await expectAccessible(page);
  });

  test('sales: the list and a sale’s record', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('sales');
    const table = app.main.getByRole('table', { name: t('sections.sales') });
    await settled(table);
    await expectAccessible(page);
    await dataRows(table).first().click();
    const sale = page.getByRole('dialog', { name: texts.startingWith('sales.detail.titleOf', { id: '' }) });
    await expect(sale.getByRole('button', { name: t('sales.detail.viewReceipt') })).toBeEnabled();
    await expectAccessible(page);
    await sale.getByRole('button', { name: t('sales.detail.viewReceipt') }).click();
    await expect(sale.getByRole('button', { name: t('sales.detail.backToSale') })).toBeVisible();
    await expectAccessible(page);
  });

  test('stock: the levels, a row’s menu, a movement and a count', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('stock');
    const table = app.main.getByRole('table', { name: t('stock.title') });
    await expect(table.getByRole('button', { name: texts.startingWith('stock.actionsOf', { name: '' }) }).first()).toBeVisible();
    await expectAccessible(page);
    await table
      .getByRole('button', { name: texts.startingWith('stock.actionsOf', { name: '' }) })
      .first()
      .click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('menuitem', { name: t('stock.movement.kinds.in') }).click();
    const movement = page.getByRole('dialog', { name: t('stock.movement.title') });
    await expect(movement.getByRole('button', { name: t('stock.movement.save') })).toBeVisible();
    await expectAccessible(page);
    await movement.getByRole('button', { name: t('common.cancel') }).click();
    await expect(movement).toBeHidden();

    await app.main.getByRole('button', { name: t('stock.count'), exact: true }).click();
    const count = page.getByRole('dialog', { name: t('stock.count') });
    await expectAccessible(page);
    // the categories arrive after the dialog: until then the choice has nothing to open
    await expect(async () => {
      await count.getByRole('button', { name: new RegExp(t('stock.counting.category')) }).click();
      await expect(count.getByRole('listbox')).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await expectAccessible(page);
    await count.getByRole('option').nth(1).click();
    await expect(count.getByRole('table', { name: t('stock.counting.grid') })).toBeVisible();
    await count.getByRole('button', { name: t('stock.counting.fill') }).click();
    await expectAccessible(page);
  });
});
