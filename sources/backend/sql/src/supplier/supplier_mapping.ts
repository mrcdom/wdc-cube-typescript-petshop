/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The read mapping of the suppliers: what the converted subjects project of a supplier (a product's supplier, its
 * name). The suppliers subject (phase 2) turns it into `SupplierRepositoryImpl`; until then, the suppliers are written
 * by the generic repository (`SqlRepository`).
 */
import { Supplier, SupplierCriteria } from 'petshop-backend-domain';
import {
  CriterionTranslator,
  JsonQueryBuilder,
  noCondition,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { EN_SUPPLIER, type EnSupplier } from './en_supplier';

const { json, jsonText } = SqlRepositoryBase;

export class SupplierMapping {
  static readonly QUERY: JsonQuery<Supplier, EnSupplier> = new JsonQueryBuilder<Supplier, EnSupplier>()
    .setAlias('su')
    .setBeanFactory(() => new Supplier())
    .setTableFactory((alias) => EN_SUPPLIER.as(alias))
    .setOrdering((t) => SupplierMapping.orderingOf(t))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => t.NAME,
    )
    .addStr(
      'cnpj',
      (b) => b.cnpj,
      (b, v) => (b.cnpj = v),
      (t) => t.CNPJ,
    )
    .addStr(
      'contacts',
      (b) => (b.contacts == null ? undefined : '[]'),
      (b, v) => (b.contacts = json(v)),
      (t) => jsonText(t.CONTACTS),
    )
    .addI32(
      'leadDays',
      (b) => b.leadDays,
      (b, v) => (b.leadDays = v),
      (t) => t.LEAD_DAYS,
    )
    .lazy((qb) => {
      qb.addBeanListField(
        'products',
        (b) => b.products,
        (b, v) => (b.products = v),
        ProductRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().SUPPLIER_ID.eq(cq.getSuperTable().ID), ProductRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /** By key. */
  static orderingOf(t: EnSupplier): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSupplier>): Condition {
    return cq.criteria instanceof SupplierCriteria ? SupplierMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnSupplier, criteria: SupplierCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.supplierId()),
      CriterionTranslator.translate(t.NAME, criteria.name()),
      CriterionTranslator.translate(t.CNPJ, criteria.cnpj()),
      CriterionTranslator.anyOf(criteria.anyOf() as SupplierCriteria[], (group) => SupplierMapping.conditions(t, group)),
    ]);
  }
}
