/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reading the data grids (`role="table"`) and the counts the panels write in their accessible names.
 */
import { expect, type Locator } from '@playwright/test';
import type { Texts } from './texts';

/** The grid's data rows (the header row is the one with column headers). */
export function dataRows(table: Locator): Locator {
  return table.getByRole('row').filter({ hasNot: table.page().getByRole('columnheader') });
}

/** The texts of one column, by its position, in the rows on screen. */
export async function columnTexts(table: Locator, index: number): Promise<string[]> {
  const rows = await dataRows(table).all();
  return Promise.all(rows.map(async (row) => (await row.getByRole('cell').nth(index).innerText()).trim()));
}

/** Waits for the grid to finish loading. */
export async function settled(table: Locator): Promise<void> {
  await expect(table).toHaveAttribute('aria-busy', 'false');
}

/** The count at the end of a facet's name: `#Dogs (2,812)` → 2812, `Food 2,371` → 2371. */
export function trailingCount(texts: Texts, name: string): number {
  const match = /([\d.,\s]+)\)?\s*$/.exec(name);
  if (!match) throw new Error(`No count at the end of “${name}”`);
  return texts.parseNumber(match[1]!);
}
