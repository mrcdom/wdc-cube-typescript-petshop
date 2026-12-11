/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a supplier's contacts (child table `supplier_contacts`, owned by the supplier: no repository of its
 * own; read through the supplier's projection, written by `SupplierRepositoryImpl` in cascade).
 */
import { SupplierContact, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { SupplierRepositoryImpl } from './supplier_repository_impl';

export class SupplierContactMapping {
  static readonly QUERY: MemoryQuery<SupplierContact, ChildRow> = new MemoryQueryBuilder<SupplierContact, ChildRow>()
    .setBeanFactory(() => new SupplierContact())
    .setTable(MemoryScope.source((db) => db.child('supplier_contacts')))
    .setOrdering(() => SupplierContactMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r['name'] as string,
    )
    .addStr(
      'phone',
      (b) => b.phone,
      (b, v) => (b.phone = v),
      (r) => r['phone'] as string,
    )
    .addStr(
      'email',
      (b) => b.email,
      (b, v) => (b.email = v),
      (r) => r['email'] as string,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        { parent: (r) => r['supplierId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['supplierId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
