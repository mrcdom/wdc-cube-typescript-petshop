/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the suppliers, for the relations of the converted subjects
 * (`Product.supplier`, read by the stock): the suppliers' repository is still the generic one, and this mapping moves
 * into `SupplierRepositoryImpl` when the suppliers subject converts (plan-repositories, phase 2).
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
import { EN_SUPPLIER, type EnSupplier } from './en_supplier';

export class SupplierMapping {
  static readonly QUERY: JsonQuery<Supplier, EnSupplier> = new JsonQueryBuilder<Supplier, EnSupplier>()
    .setAlias('su')
    .setBeanFactory(() => new Supplier())
    .setTableFactory((alias) => EN_SUPPLIER.as(alias))
    .setOrdering((t, criteria) => SupplierMapping.orderingOf(t, criteria))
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
    .build();

  static orderingOf(t: EnSupplier, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSupplier>): Condition {
    return cq.criteria instanceof SupplierCriteria ? SupplierMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnSupplier, criteria: SupplierCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.supplierId()),
      CriterionTranslator.anyOf(criteria.anyOf() as SupplierCriteria[], (group) => SupplierMapping.conditions(t, group)),
    ]);
  }
}
