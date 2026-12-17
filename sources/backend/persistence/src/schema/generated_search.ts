/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 6 (generated search texts): the stored search texts of the product list (`<column>_search` of the
 * products' name in each language, SKU and EAN, and of the categories' name in each language), which the repositories
 * and the seed loading computed and wrote with each text (`normalize`), become columns the database generates
 * (`GENERATED ALWAYS AS … STORED`) by `wdc_fold` (migration 5): the same rule as the folded patterns of the other
 * lists and as `Words.fold`, and nothing to write. `NULL` for an empty text, as before, so the language's search text
 * falls back to the default's (`translatedOf`).
 *
 * Kept stored rather than folded in each query: the list searches every product by substring (`strpos`), and folding
 * the name, the SKU and the EAN of the 5000 products per query cost 20–40 ms against about 1.5 ms (a trigram index
 * helps only the rare words of three letters or more).
 */
import { C } from './sql-helpers';

/** The search text of each column: `[table, column]`. */
const SEARCHED: readonly (readonly [string, string])[] = [
  ['products', 'name'],
  ['products', 'name_pt'],
  ['products', 'name_it'],
  ['products', 'sku'],
  ['products', 'ean'],
  ['categories', 'name'],
  ['categories', 'name_pt'],
  ['categories', 'name_it'],
];

/** The statements of migration 6: per table, the written columns dropped, then generated again. */
export const GENERATED_SEARCH: readonly string[] = ['products', 'categories'].flatMap((table) => {
  const columns = SEARCHED.filter(([t]) => t === table).map(([, column]) => column);
  return [
    `ALTER TABLE ${table} ${columns.map((column) => `DROP COLUMN ${column}_search`).join(', ')}`,
    `ALTER TABLE ${table} ${columns
      .map((column) => `ADD COLUMN ${column}_search text ${C} GENERATED ALWAYS AS (NULLIF(wdc_fold(${column}), '')) STORED`)
      .join(', ')}`,
  ];
});
