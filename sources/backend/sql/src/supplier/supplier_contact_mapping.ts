/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a supplier's contacts (child table `supplier_contacts`, owned by the supplier: no repository of its
 * own; read through the supplier's projection, written by `SupplierRepositoryImpl` in cascade).
 */
import { SupplierContact } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { EN_SUPPLIER_CONTACT, type EnSupplierContact } from './en_supplier_contact';
import { SupplierRepositoryImpl } from './supplier_repository_impl';

export class SupplierContactMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<SupplierContact, EnSupplierContact> = new JsonQueryBuilder<SupplierContact, EnSupplierContact>()
    .setAlias('sct')
    .setBeanFactory(() => new SupplierContact())
    .setTableFactory((alias) => EN_SUPPLIER_CONTACT.as(alias))
    .setOrdering((t) => SupplierContactMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addStr('name',     (t) => t.NAME)
    .addStr('phone',    (t) => t.PHONE)
    .addStr('email',    (t) => t.EMAIL)
    .lazy((qb) => qb
      .addBeanField('supplier', SupplierRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.SUPPLIER_ID), SupplierRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.SUPPLIER_ID)))
    .build();

  /** The list order. */
  static orderingOf(t: EnSupplierContact): SortField[] {
    return [t.POS.asc()];
  }
}
