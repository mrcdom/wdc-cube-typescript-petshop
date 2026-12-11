/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a supplier's contacts (child table `supplier_contacts`, owned by the supplier: no repository of its
 * own; read through the supplier's projection, written by `SupplierRepositoryImpl` in cascade).
 */
import { SupplierContact, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { SupplierRepositoryImpl } from './supplier_repository_impl';

export class SupplierContactMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<SupplierContact, ChildRow> = new MemoryQueryBuilder<SupplierContact, ChildRow>()
    .setBeanFactory(() => new SupplierContact())
    .setTable((ctx) => ctx.ambient.db.child('supplier_contacts'))
    .setOrdering(() => SupplierContactMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addStr('name',     (r) => r['name'] as string)
    .addStr('phone',    (r) => r['phone'] as string)
    .addStr('email',    (r) => r['email'] as string)
    .lazy((qb) => qb
      .addBeanField('supplier', SupplierRepositoryImpl.QUERY, { parent: (r) => r['supplierId'], child: (r) => r.id }, SupplierRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['supplierId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
