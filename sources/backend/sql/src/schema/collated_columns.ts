/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 3 (collated columns): the stored sort keys (`<column>_sort`, the domain's `sortKey`) and search texts
 * (`<column>_search`, `normalize`) of the texts the product list sorts and searches by, written with the text (the
 * repositories, the seed loading; `NULL` for an empty text). Computing them in the query (a `translate` over every
 * accented letter, per row) took a quarter of a second for the 5000 products. The seed version changes with it, so
 * an existing database is loaded again and gets them filled.
 */
import { C } from './sql-helpers';

const columns = (...names: string[]) => names.map((name) => `ADD COLUMN ${name} text ${C}`).join(', ');

/** The statements of migration 3. */
export const COLLATED_COLUMNS: readonly string[] = [
  `ALTER TABLE products ${columns('name_sort', 'name_pt_sort', 'name_it_sort', 'name_search', 'name_pt_search', 'name_it_search', 'sku_sort', 'sku_search', 'ean_search')}`,
  `ALTER TABLE categories ${columns('name_sort', 'name_pt_sort', 'name_it_sort', 'name_search', 'name_pt_search', 'name_it_search')}`,
  `ALTER TABLE suppliers ${columns('name_sort')}`,
];
