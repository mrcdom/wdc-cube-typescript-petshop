/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The browser's Back as a person presses it: a filter chosen is a step of its own, and Back undoes it; a record that
 * gets its id on the first save completes the address on screen (written over the entry), so Back goes to where the
 * person came from instead of to the empty form again.
 */
import { expect, test } from './support/fixtures';

test.beforeEach(async ({ app, page }) => {
  await app.signIn();
  await app.section('campaigns');
  // the screen shows before its trip lands; a click before the address is published would fold the two into one entry
  await expect.poll(() => page.url()).toContain('/store/campaigns');
});

test('Back after a filter undoes the filter', async ({ app, page, texts }) => {
  const { t } = texts;
  const statuses = app.main.getByRole('radiogroup', { name: t('campaigns.list.statusLabel') });
  const all = statuses.getByRole('radio', { name: t('campaigns.statusFilter.all'), exact: true });
  const drafts = statuses.getByRole('radio', { name: t('campaigns.statusFilter.draft'), exact: true });
  await expect(all).toBeChecked();
  const unfiltered = page.url();
  // the radio is drawn over by its own control: the user clicks its label
  await statuses.getByText(t('campaigns.statusFilter.draft'), { exact: true }).click();
  await expect(drafts).toBeChecked();
  // the filter entered the address (sealed: only that it changed is visible)
  await expect.poll(() => page.url()).not.toBe(unfiltered);

  await page.goBack();
  await expect.poll(() => page.url()).toBe(unfiltered);
  await expect(all).toBeChecked();
  await expect(app.title).toHaveText(t('sections.campaigns'));
});

test('Back after saving a new campaign goes to the list, not to the empty form', async ({ app, page, texts }) => {
  const { t } = texts;
  const subject = 'Spring check-up';
  await app.main.getByRole('button', { name: t('campaigns.list.newCampaign') }).click();
  const empty = page.getByRole('dialog', { name: t('campaigns.editor.newTitle') });
  await expect(empty).toBeVisible();
  const emptyAddress = page.url();

  await empty.getByRole('textbox', { name: t('campaigns.editor.subject') }).fill(subject);
  await empty.getByRole('button', { name: t('campaigns.editor.saveDraft') }).click();
  const saved = page.getByRole('dialog', { name: t('campaigns.editor.titleOf', { title: subject }) });
  await expect(saved.getByRole('status')).toHaveText(t('campaigns.editor.draftSaved'));
  // the campaign's id entered the address
  await expect.poll(() => page.url()).not.toBe(emptyAddress);

  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(app.title).toHaveText(t('sections.campaigns'));
  await expect(app.main.getByRole('button', { name: new RegExp(subject) })).toBeVisible();
});
