/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a customer's phones (child table `customer_phones`, owned by the customer: no repository of its own;
 * read through the customer's projection, written by `CustomerRepositoryImpl` in cascade).
 */
import { CustomerPhone } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { CustomerRepositoryImpl } from './customer_repository_impl';
import { EN_CUSTOMER_PHONE, type EnCustomerPhone } from './en_customer_phone';

export class CustomerPhoneMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<CustomerPhone, EnCustomerPhone> = new JsonQueryBuilder<CustomerPhone, EnCustomerPhone>()
    .setAlias('cph')
    .setBeanFactory(() => new CustomerPhone())
    .setTableFactory((alias) => EN_CUSTOMER_PHONE.as(alias))
    .setOrdering((t) => CustomerPhoneMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addStr('phone',    (t) => t.PHONE)
    .lazy((qb) => qb
      .addBeanField('customer', CustomerRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.CUSTOMER_ID), CustomerRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.CUSTOMER_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnCustomerPhone): SortField[] {
    return [t.POS.asc()];
  }
}
