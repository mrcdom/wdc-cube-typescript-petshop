/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a customer's phones (child table `customer_phones`, owned by the customer: no repository of its own;
 * read through the customer's projection, written by `CustomerRepositoryImpl` in cascade).
 */
import { CustomerPhone, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { CustomerRepositoryImpl } from './customer_repository_impl';

export class CustomerPhoneMapping {
  static readonly QUERY: MemoryQuery<CustomerPhone, ChildRow> = new MemoryQueryBuilder<CustomerPhone, ChildRow>()
    .setBeanFactory(() => new CustomerPhone())
    .setTable(MemoryScope.source((db) => db.child('customer_phones')))
    .setOrdering(() => CustomerPhoneMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addStr(
      'phone',
      (b) => b.phone,
      (b, v) => (b.phone = v),
      (r) => r['phone'] as string,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        { parent: (r) => r['customerId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['customerId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
