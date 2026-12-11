/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the products, for the relations of the converted subjects
 * (`Supplier.products`, `PurchaseOrderItem.product`): the products' repository is still the generic one, and this
 * mapping moves into `ProductRepositoryImpl` when the catalog subject converts (plan-repositories, phase 2).
 */
import { Product, ProductCriteria } from 'petshop-backend-domain';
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
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import { EN_PRODUCT, type EnProduct } from './en_product';

const { translated } = SqlRepositoryBase;

export class ProductMapping {
  static readonly QUERY: JsonQuery<Product, EnProduct> = new JsonQueryBuilder<Product, EnProduct>()
    .setAlias('pr')
    .setBeanFactory(() => new Product())
    .setTableFactory((alias) => EN_PRODUCT.as(alias))
    .setOrdering((t, criteria) => ProductMapping.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'sku',
      (b) => b.sku,
      (b, v) => (b.sku = v),
      (t) => t.SKU,
    )
    .addStr(
      'ean',
      (b) => b.ean,
      (b, v) => (b.ean = v),
      (t) => t.EAN,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => translated([t.NAME, t.NAME_PT, t.NAME_IT]),
    )
    .addI32(
      'price',
      (b) => b.price,
      (b, v) => (b.price = v),
      (t) => t.PRICE,
    )
    .addI32(
      'cost',
      (b) => b.cost,
      (b, v) => (b.cost = v),
      (t) => t.COST,
    )
    .addBit(
      'active',
      (b) => b.active,
      (b, v) => (b.active = v),
      (t) => t.ACTIVE,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SUPPLIER_ID), SupplierRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.SUPPLIER_ID),
      );
    })
    .build();

  static orderingOf(t: EnProduct, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (for the mappings that filter a collection of products)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnProduct>): Condition {
    return cq.criteria instanceof ProductCriteria ? ProductMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnProduct, criteria: ProductCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.productId()),
      CriterionTranslator.translate(t.CATEGORY_ID, criteria.categoryId()),
      CriterionTranslator.translate(t.SUPPLIER_ID, criteria.supplierId()),
      CriterionTranslator.translate(t.SKU, criteria.sku()),
      CriterionTranslator.translate(t.EAN, criteria.ean()),
      CriterionTranslator.translate(translated([t.NAME, t.NAME_PT, t.NAME_IT]), criteria.name()),
      CriterionTranslator.translate(t.ACTIVE, criteria.active()),
      CriterionTranslator.anyOf(criteria.anyOf() as ProductCriteria[], (group) => ProductMapping.conditions(t, group)),
    ]);
  }
}
