/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a customer's phones (child table `customer_phones`, owned by the customer: no repository of its own;
 * read through the customer's projection, written by `CustomerRepositoryImpl` in cascade).
 */
import { CustomerPhone, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { CustomerRepositoryImpl } from './customer_repository_impl';

export class CustomerPhoneMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<CustomerPhone, ChildRow> = new MemoryQueryBuilder<CustomerPhone, ChildRow>()
    .setBeanFactory(() => new CustomerPhone())
    .setTable((ctx) => ctx.ambient.db.child('customer_phones'))
    .setOrdering(() => CustomerPhoneMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addStr('phone',    (r) => r['phone'] as string)
    .lazy((qb) => qb
      .addBeanField('customer', CustomerRepositoryImpl.QUERY, { parent: (r) => r['customerId'], child: (r) => r.id }, CustomerRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['customerId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
