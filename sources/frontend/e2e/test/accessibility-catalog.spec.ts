/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe (WCAG 2.1 A and AA) on the catalog's back office, in each theme: the suppliers (the list, a record, a purchase
 * order with an item), the services (the table and a new service), the campaigns (the list, a campaign sent, and
 * each tab of a new one's editor) and the breeds.
 */
import { expect, test } from './support/fixtures';
import { expectAccessible, inEachTheme } from './support/axe';
import { dataRows, settled } from './support/grid';

inEachTheme(() => {
  test.beforeEach(async ({ app }) => {
    await app.signIn();
  });

  test('suppliers: the list, a record and a purchase order', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('suppliers');
    const list = app.main.getByRole('table').first();
    await settled(list);
    await expectAccessible(page);

    await dataRows(list).first().click();
    await expect(app.main.getByRole('button', { name: t('suppliers.detail.newOrder') })).toBeVisible();
    await settled(app.main.getByRole('table', { name: t('suppliers.detail.ordersGrid') }));
    await expectAccessible(page);

    await app.main.getByRole('button', { name: t('suppliers.detail.newOrder') }).click();
    const order = page.getByRole('dialog', { name: texts.startingWith('suppliers.order.title') });
    await expect(order.getByRole('button', { name: t('suppliers.order.add'), exact: true })).toBeVisible();
    await expectAccessible(page);
    const product = order.getByRole('combobox', { name: t('suppliers.order.pickerCaption') });
    // every SKU starts with PC: the supplier's products
    await product.pressSequentially('pc');
    const option = page.getByRole('option').first();
    await expect(option).toBeVisible();
    await expectAccessible(page);
    await option.click();
    await order.getByRole('button', { name: t('suppliers.order.add'), exact: true }).click();
    await expect(dataRows(order.getByRole('table', { name: t('suppliers.order.itemsGrid') }))).toHaveCount(1);
    await expectAccessible(page);
  });

  test('services: the table and a new service', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('services');
    await expect(app.main.getByRole('table').first()).toBeVisible();
    await expectAccessible(page);
    await app.main.getByRole('button', { name: t('services.newService') }).click();
    const dialog = page.getByRole('dialog', { name: t('services.newService') });
    await expect(dialog.getByRole('textbox', { name: t('services.form.name') })).toBeVisible();
    await dialog.getByRole('button', { name: new RegExp(t('services.form.category')) }).click();
    await expect(dialog.getByRole('listbox')).toBeVisible();
    await expectAccessible(page);
  });

  test('campaigns: the list and every tab of the editor', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('campaigns');
    // a campaign's card, named by its title, its status and its audience: the first one sent
    const card = app.main.getByRole('button', { name: new RegExp(` ${t('campaigns.status.sent')} `) }).first();
    await expect(card).toBeVisible();
    await expectAccessible(page);

    // a campaign sent: read only
    await card.click();
    const sent = page.getByRole('dialog', { name: texts.startingWith('campaigns.editor.titleOf', { title: '' }) });
    await expect(sent.getByRole('tab', { name: t('campaigns.editor.tabContent') })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(sent).toBeHidden();

    // a new one: the editor's toolbar, then each tab
    await app.main.getByRole('button', { name: t('campaigns.list.newCampaign') }).click();
    const editor = page.getByRole('dialog', { name: t('campaigns.editor.newTitle') });
    await expect(editor.getByRole('toolbar', { name: t('components.rich.toolbar') })).toBeVisible();
    await expectAccessible(page);
    for (const tab of ['tabAudience', 'tabPreview'] as const) {
      await editor.getByRole('tab', { name: t(`campaigns.editor.${tab}`) }).click();
      await expect(editor.getByRole('tab', { name: t(`campaigns.editor.${tab}`) })).toHaveAttribute('aria-selected', 'true');
      await expectAccessible(page);
    }
  });

  test('breeds', async ({ app, page, texts }) => {
    await app.section('breeds');
    await expect(app.main.getByRole('tree', { name: texts.t('breeds.tree') })).toBeVisible();
    await expect(app.main.getByText(texts.t('breeds.loading'))).toHaveCount(0);
    await expectAccessible(page);
  });
});
