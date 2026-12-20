/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe (WCAG 2.1 A and AA) on the settings and the shell's dialogs, in each theme: each section of the settings (the
 * store, the hours, the users with a user's dialog, the appearance, the demo controls with the restore's
 * confirmation), the unit picker open and every page of the tour.
 */
import { expect, test } from './support/fixtures';
import { expectAccessible, inEachTheme } from './support/axe';
import { dataRows, settled } from './support/grid';
import type { MessageKey } from './support/texts';

inEachTheme(() => {
  test.beforeEach(async ({ app }) => {
    await app.signIn();
  });

  test('settings: every section, a user and the demo controls', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.section('settings');
    const sections = app.main.getByRole('navigation', { name: t('settings.sectionsAria') });
    await expect(app.main.getByRole('textbox', { name: t('settings.unit.name') })).toBeVisible();
    await expectAccessible(page);

    await sections.getByRole('button', { name: new RegExp(t('settings.section.hours.label')) }).click();
    await expect(app.main.getByText(t('settings.hours.title'))).toBeVisible();
    await expectAccessible(page);

    await sections.getByRole('button', { name: new RegExp(t('settings.section.users.label')) }).click();
    const users = app.main.getByRole('table', { name: t('settings.users.aria') });
    await settled(users);
    await expectAccessible(page);
    await dataRows(users).first().click();
    const user = page.getByRole('dialog', { name: texts.startingWith('settings.user.title', { name: '' }) });
    await expect(user.getByRole('textbox', { name: t('settings.user.name'), exact: true })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(user).toBeHidden();

    await sections.getByRole('button', { name: new RegExp(t('settings.section.appearance.label')) }).click();
    await expect(app.main.getByRole('button', { name: t('settings.appearance.apply') })).toBeVisible();
    await expectAccessible(page);

    await sections.getByRole('button', { name: new RegExp(t('settings.section.api.label')) }).click();
    await expect(app.main.getByRole('slider').first()).toBeVisible();
    await expectAccessible(page);
    await app.main.getByRole('button', { name: t('settings.api.restoreAsk') }).click();
    await expect(app.main.getByRole('alertdialog', { name: t('settings.api.confirmAria') })).toBeVisible();
    await expectAccessible(page);
  });

  test('the shell: the unit picker open and every page of the tour', async ({ page, texts }) => {
    const { t } = texts;
    await page
      .getByRole('banner')
      .getByRole('button', { name: new RegExp(`^${t('shell.unit')} `) })
      .click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    await page
      .getByRole('banner')
      .getByRole('button', { name: t('shell.tour') })
      .click();
    const tour = page.getByRole('dialog', { name: t('tour.title') });
    for (let n = 1; n <= 6; n++) {
      await expect(tour.getByRole('heading', { name: t(`tour.p${n}.title` as MessageKey) })).toBeVisible();
      await expectAccessible(page);
      if (n < 6) await tour.getByRole('button', { name: t('tour.next') }).click();
    }
  });
});
