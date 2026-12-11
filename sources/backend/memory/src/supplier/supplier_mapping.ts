/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The read mapping of the suppliers in memory (see the SQL one): what the converted subjects project of a supplier.
 * The suppliers subject (phase 2) turns it into `SupplierRepositoryImpl`; until then, the suppliers are written by the
 * generic repository (`MemoryRepository`).
 */
import { Supplier } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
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
    .addStr(
      'cnpj',
      (b) => b.cnpj,
      (b, v) => (b.cnpj = v),
      (r) => r.cnpj,
    )
    .addField(
      'contacts',
      (b) => b.contacts,
      (b, v) => (b.contacts = v),
      (r) => r.contacts,
      [],
    )
    .addI32(
      'leadDays',
      (b) => b.leadDays,
      (b, v) => (b.leadDays = v),
      (r) => r.leadDays,
    )
    .lazy((qb) => {
      qb.addBeanListField(
        'products',
        (b) => b.products,
        (b, v) => (b.products = v),
        ProductRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.supplierId },
      );
    })
    .lazy((qb) => SupplierMapping.applyConditions(qb))
    .build();

  /** By key. */
  static orderingOf(): SortKey<SupplierRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<Supplier, SupplierRow>): void {
    qb.addCriterion('supplierId', (r) => r.id)
      .addCriterion('name', (r) => r.name)
      .addCriterion('cnpj', (r) => r.cnpj);
  }
}
