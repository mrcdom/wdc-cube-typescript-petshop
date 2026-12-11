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
  static readonly QUERY: JsonQuery<CustomerPhone, EnCustomerPhone> = new JsonQueryBuilder<CustomerPhone, EnCustomerPhone>()
    .setAlias('cph')
    .setBeanFactory(() => new CustomerPhone())
    .setTableFactory((alias) => EN_CUSTOMER_PHONE.as(alias))
    .setOrdering((t) => CustomerPhoneMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addStr(
      'phone',
      (b) => b.phone,
      (b, v) => (b.phone = v),
      (t) => t.PHONE,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CUSTOMER_ID)),
        (key) => key.addI64('id', (t) => t.CUSTOMER_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnCustomerPhone): SortField[] {
    return [t.POS.asc()];
  }
}
