/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the products, for the relations of the converted subjects
 * (`StockLevel.product`, `StockMovement.product`): the products' repository is still the generic one, and this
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
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { CategoryMapping } from '../category/category_mapping';
import { SupplierMapping } from '../supplier/supplier_mapping';
import { EN_PRODUCT, type EnProduct } from './en_product';

const nameOf = (t: EnProduct): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];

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
      (t) => SqlRepositoryBase.translated(nameOf(t)),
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
        'category',
        (b) => b.category,
        (b, v) => (b.category = v),
        CategoryMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CATEGORY_ID), CategoryMapping.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.CATEGORY_ID),
      );
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SUPPLIER_ID), SupplierMapping.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.SUPPLIER_ID),
      );
    })
    .build();

  static orderingOf(t: EnProduct, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnProduct>): Condition {
    return cq.criteria instanceof ProductCriteria ? ProductMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnProduct, criteria: ProductCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.productId()),
      CriterionTranslator.translate(t.CATEGORY_ID, criteria.categoryId()),
      CriterionTranslator.translate(t.SUPPLIER_ID, criteria.supplierId()),
      CriterionTranslator.translate(t.ACTIVE, criteria.active()),
      CriterionTranslator.anyOf(criteria.anyOf() as ProductCriteria[], (group) => ProductMapping.conditions(t, group)),
    ]);
  }
}
