/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base class of the typed tables and the factory of each collection's class.
 */
import { Table, type Column } from 'wdc-framework-sql';
import type { ColumnSpec } from './column-spec';

/** A collection's table: the columns by column name. */
export abstract class PetshopTable extends Table {
  /** The table name (a collection's, or a child table's). */
  abstract readonly collection: string;
  abstract readonly specs: readonly ColumnSpec[];
  /** The columns, by column name. */
  abstract readonly cols: Readonly<Record<string, Column<unknown>>>;
}

/** The table class of a collection (or a child table), with the columns from the specs. */
export function tableClass(name: string, specs: readonly ColumnSpec[]): new (alias?: string) => PetshopTable {
  return class extends PetshopTable {
    readonly collection = name;
    readonly specs = specs;
    readonly cols: Record<string, Column<unknown>> = {};
    constructor(alias?: string) {
      super(name, alias);
      for (const spec of specs) this.cols[spec.column] = this.column<unknown>(spec.column, { primaryKey: !!spec.key });
    }
  };
}
