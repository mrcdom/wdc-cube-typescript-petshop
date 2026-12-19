/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A table as the seed load writes it: its name and the columns of its mapping (`ColumnSpec`), in their order, built
 * from the declaration (`TABLES`) rather than written by hand — the load goes through every table and child table.
 */
import { Table, type Column } from 'wdc-persistence-sql';
import type { ColumnSpec } from './column-spec';

export class LoadTable extends Table {
  /** The mapping's columns, in the order of the specs. */
  readonly columns: readonly Column[];

  constructor(name: string, specs: readonly ColumnSpec[]) {
    super(name);
    this.columns = specs.map((spec) => this.column(spec.column));
  }
}
