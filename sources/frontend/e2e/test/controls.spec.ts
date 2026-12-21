/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The drawing of the form controls, measured: the checkbox's check sits in the middle of its box, inside it (an inline
 * drawing in the indicator once took the line's height and sat low, past the bottom edge).
 */
import { expect, test } from './support/fixtures';

test('the checkbox: the check centred inside its box', async ({ app, texts }) => {
  const { t } = texts;
  await app.signIn();
  await app.section('settings');
  await app.main
    .getByRole('navigation', { name: t('settings.sectionsAria') })
    .getByRole('button', { name: new RegExp(t('settings.section.hours.label')) })
    .click();
  const checked = app.main.locator('.checkbox[data-checked]');
  await expect(checked.first()).toBeVisible();

  const offsets = await checked.evaluateAll((boxes) =>
    boxes.map((box) => {
      const control = box.querySelector('.checkbox-control')!.getBoundingClientRect();
      const check = box.querySelector('.checkbox-control svg')!.getBoundingClientRect();
      return {
        dx: check.x + check.width / 2 - (control.x + control.width / 2),
        dy: check.y + check.height / 2 - (control.y + control.height / 2),
        inside: check.top >= control.top && check.bottom <= control.bottom && check.left >= control.left && check.right <= control.right,
      };
    }),
  );
  expect(offsets.length).toBeGreaterThan(0);
  for (const { dx, dy, inside } of offsets) {
    expect(Math.abs(dx)).toBeLessThan(0.5);
    expect(Math.abs(dy)).toBeLessThan(0.5);
    expect(inside).toBe(true);
  }
});
