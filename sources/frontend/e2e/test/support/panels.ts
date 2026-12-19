/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The lists' panels: the pickers (Kobalte selects, whose trigger is named “<label> <value>”) and their options with
 * counts (“In debt (207)”).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import type { Texts } from './texts';
import { trailingCount } from './grid';

/** A text as a literal in a regular expression. */
export const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The picker labelled `label` (its trigger: the label, then the value chosen). */
export function picker(scope: Locator | Page, label: string): Locator {
  return scope.getByRole('button', { name: new RegExp(`^${literal(label)} .`) });
}

/**
 * Opens a picker, once its panel's counts arrived (the trigger shows its value with a count); a click while the panel
 * is still being replaced by the one with the counts can be lost, so it is clicked again until the list shows.
 */
async function open(page: Page, trigger: Locator): Promise<Locator> {
  const list = page.getByRole('listbox');
  await expect(trigger).toHaveText(/\(\d/);
  await expect(async () => {
    if (!(await list.isVisible())) await trigger.click();
    await expect(list).toBeVisible({ timeout: 1_000 });
  }).toPass();
  return list;
}

/** Opens a picker and reads its options: their names and counts. */
export async function pickerOptions(page: Page, trigger: Locator, texts: Texts): Promise<{ name: string; count: number }[]> {
  const list = await open(page, trigger);
  const names = await list.getByRole('option').allInnerTexts();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  return names.map((name) => ({ name: name.trim(), count: trailingCount(texts, name.trim()) }));
}

/** Chooses the option whose name starts with `label` (“In debt” → “In debt (207)”); its count. */
export async function choose(page: Page, trigger: Locator, label: string, texts: Texts): Promise<number> {
  const list = await open(page, trigger);
  const option = list.getByRole('option', { name: new RegExp(`^${literal(label)} \\(`) });
  const count = trailingCount(texts, (await option.innerText()).trim());
  await option.click();
  await expect(trigger).toContainText(label);
  return count;
}
