/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 5 (folded search): the text searches of the lists (customers, pets, sales, suppliers) run in the query, as
 * folded patterns (`containingFolded`: `wdc_fold(column) LIKE wdc_fold('%word%')`, accents and case aside on both
 * sides), instead of reading every row to filter it here.
 *
 * - **`wdc_fold`** (and the words functions beside it) from `wordsDdl()` of `wdc-persistence-sql`: plain SQL, no
 *   extension, the same rule as `Words.fold` in JavaScript.
 * - **Trigram indexes of the folded text** (`foldIndex`, extension `pg_trgm`) on the searched columns of the bigger
 *   tables, so a pattern with three letters or more does not read the whole table. On small tables, or a pattern
 *   that matches most rows, the planner reads the table anyway, with the same answer. PGlite needs the extension
 *   loaded (`extensions: { pg_trgm }`) wherever the database opens.
 *
 * The statements are made only when the migration runs: the words DDL is long (tens of KB) and is generated from the
 * Unicode tables of the running engine.
 */
import { foldIndex, trigramDdl, wordsDdl } from 'wdc-persistence-sql';

/** The searched columns indexed: `[table, column]`. */
const INDEXED: readonly (readonly [string, string])[] = [
  ['customers', 'name'],
  ['customers', 'cpf'],
  ['customers', 'email'],
  ['customer_phones', 'phone'],
  ['pets', 'name'],
  ['suppliers', 'name'],
  ['suppliers', 'cnpj'],
  ['supplier_contacts', 'name'],
  ['users', 'name'],
];

/** The statements of migration 5 (made when asked for). */
export function foldedSearch(): readonly string[] {
  return [
    // one statement per function: PGlite and the extended protocol take one at a time
    ...wordsDdl()
      .split(/;\n(?=CREATE )/)
      .map((statement) => statement.trim())
      .filter(Boolean),
    trigramDdl().trim(),
    ...INDEXED.map(([table, column]) => foldIndex(`${table}_${column}_folded`, table, column)),
  ];
}
