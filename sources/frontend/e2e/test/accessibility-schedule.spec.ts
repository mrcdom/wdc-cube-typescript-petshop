/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * axe (WCAG 2.1 A and AA) on the schedule, in each theme: a working day with its appointments (the services' colours
 * on the cards), a card's status menu and the reminders, the week, an appointment's record, and every step of a new
 * appointment (the owner's suggestions open, a pet, a service, a time picked, the review).
 */
import { expect, test } from './support/fixtures';
import { expectAccessible, inEachTheme } from './support/axe';

inEachTheme(() => {
  test.beforeEach(async ({ app }) => {
    await app.signIn();
    // the title is the day shown
    await app.section('schedule', /\d{4}/);
  });

  test('a working day, a card’s menu, the reminders, the week and an appointment', async ({ app, page, texts }) => {
    const { t } = texts;
    const next = app.main.getByRole('button', { name: t('schedule.bar.nextDay') });
    // the next day with appointments (the store closes on some days)
    // each card's button, named by what it shows (beside it, its status menu)
    const menu = texts.startingWith('schedule.card.status', { pet: '' });
    const cards = app.main.getByRole('listitem').getByRole('button', { name: new RegExp(`^(?!${menu.source.slice(1)})`) });
    for (let tries = 0; tries < 7 && (await cards.count()) === 0; tries++) {
      await next.click();
      await expect(app.main.getByText(t('schedule.loading'))).toHaveCount(0);
    }
    await expect(cards.first()).toBeVisible();
    await expectAccessible(page);

    await app.main
      .getByRole('button', { name: /^Status of / })
      .first()
      .click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');

    await app.main.getByRole('button', { name: /^Reminders/ }).click();
    await expect(app.main.getByRole('complementary', { name: t('schedule.reminders') })).toBeVisible();
    await expectAccessible(page);
    await app.main.getByRole('button', { name: t('schedule.remindersPanel.close') }).click();

    await app.main.getByRole('radio', { name: t('schedule.bar.weekView') }).click();
    await expect(app.main.getByRole('button', { name: t('schedule.bar.nextWeek') })).toBeVisible();
    await expect(cards.first()).toBeVisible();
    await expectAccessible(page);

    await cards.first().click();
    const visit = page.getByRole('dialog', { name: texts.startingWith('schedule.visit.title') });
    await expect(visit.getByRole('button', { name: t('schedule.visit.close') }).last()).toBeVisible();
    await expectAccessible(page);
  });

  test('a new appointment, step by step', async ({ app, page, texts }) => {
    const { t } = texts;
    await app.main.getByRole('button', { name: t('schedule.bar.newVisit') }).click();
    const dialog = page.getByRole('dialog', { name: t('schedule.new.title') });
    const nextStep = dialog.getByRole('button', { name: t('schedule.new.next') });
    await expectAccessible(page);

    // 1. the owner: the suggestions open, then one picked
    await dialog.getByRole('combobox', { name: t('schedule.new.customer') }).pressSequentially('silva');
    const option = page.getByRole('option').first();
    await expect(option).toBeVisible();
    await expectAccessible(page);
    // picked, the owner leads to the next step
    await option.click();

    // 2. the pet: picked, it leads to the next step too
    const pet = dialog.getByRole('radio').first();
    await expect(pet).toBeVisible();
    await expectAccessible(page);
    await pet.click();

    // 3. a service
    const service = dialog.getByRole('checkbox').first();
    await expect(service).toBeVisible();
    // the box drawn over the input takes the click, as a person clicks it: on its label
    await dialog.getByText(/^Standard bath · /).click();
    await expect(service).toBeChecked();
    await expect(nextStep).toBeEnabled();
    await expectAccessible(page);
    await nextStep.click();

    // 4. a time: the first day ahead with open times (the store closes on some days)
    const slot = dialog.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first();
    const date = dialog.getByRole('textbox', { name: t('schedule.new.date') });
    const today = new Date(await date.inputValue());
    for (let ahead = 0; ahead < 8 && (await slot.count()) === 0; ahead++) {
      const day = new Date(today.getTime() + ahead * 86_400_000).toISOString().slice(0, 10);
      await date.fill(day);
      await date.blur();
      await expect(dialog.getByText(t('schedule.new.searchingSlots'))).toHaveCount(0);
    }
    await expect(slot).toBeVisible();
    await expectAccessible(page);
    // picked, the time leads to the review
    await slot.click();

    // 5. the review
    await expect(dialog.getByRole('button', { name: t('schedule.new.book') })).toBeVisible();
    await expectAccessible(page);
  });
});
