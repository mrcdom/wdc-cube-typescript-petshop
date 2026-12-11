/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the suppliers, for the relations of the converted subjects
 * (`Product.supplier`, read by the stock): the suppliers' repository is still the generic one, and this mapping moves
 * into `SupplierRepositoryImpl` when the suppliers subject converts (plan-repositories, phase 2).
 */
import { Supplier } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';

type SupplierRow = StoredRow<'suppliers'>;

export class SupplierMapping {
  static readonly QUERY: MemoryQuery<Supplier, SupplierRow> = new MemoryQueryBuilder<Supplier, SupplierRow>()
    .setBeanFactory(() => new Supplier())
    .setTable(MemoryScope.source((db) => db.tables.suppliers))
    .setOrdering(() => SupplierMapping.orderingOf())
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r.name,
    )
    .lazy((qb) => SupplierMapping.applyConditions(qb))
    .build();

  static orderingOf(): SortKey<SupplierRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Supplier, SupplierRow>): void {
    qb.addCriterion('supplierId', (r) => r.id);
  }
}
