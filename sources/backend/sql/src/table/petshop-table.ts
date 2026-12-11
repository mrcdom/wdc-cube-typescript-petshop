/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A classe base das tabelas tipadas e a fábrica da classe de cada coleção.
 */
import type { CollectionName } from 'petshop-backend-domain';
import { Table, type Column } from 'wdc-framework-sql';
import type { ColumnSpec } from './column-spec';

/** A tabela de uma coleção: as colunas pelo nome da coluna. */
export abstract class PetshopTable extends Table {
  abstract readonly collection: CollectionName;
  abstract readonly specs: readonly ColumnSpec[];
  /** As colunas, pelo nome da coluna. */
  abstract readonly cols: Readonly<Record<string, Column<unknown>>>;
}

/** A classe da tabela de uma coleção, com as colunas das especificações. */
export function tableClass(name: CollectionName, specs: readonly ColumnSpec[]): new (alias?: string) => PetshopTable {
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
