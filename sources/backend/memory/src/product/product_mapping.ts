/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The read mapping of the products, for the relations of the converted subjects
 * (`Supplier.products`, `PurchaseOrderItem.product`): the products' repository is still the generic one, and this
 * mapping moves into `ProductRepositoryImpl` when the catalog subject converts (plan-repositories, phase 2).
 */
import { Product } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import type { StoredRow } from '../tables';

type ProductRow = StoredRow<'products'>;
const { translated } = MemoryRepositoryBase;

export class ProductMapping {
  static readonly QUERY: MemoryQuery<Product, ProductRow> = new MemoryQueryBuilder<Product, ProductRow>()
    .setBeanFactory(() => new Product())
    .setTable(MemoryScope.source((db) => db.tables.products))
    .setOrdering(() => ProductMapping.orderingOf())
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'sku',
      (b) => b.sku,
      (b, v) => (b.sku = v),
      (r) => r.sku,
    )
    .addStr(
      'ean',
      (b) => b.ean,
      (b, v) => (b.ean = v),
      (r) => r.ean,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => translated(r, 'name'),
    )
    .addI32(
      'price',
      (b) => b.price,
      (b, v) => (b.price = v),
      (r) => r.price,
    )
    .addI32(
      'cost',
      (b) => b.cost,
      (b, v) => (b.cost = v),
      (r) => r.cost,
    )
    .addBit(
      'active',
      (b) => b.active,
      (b, v) => (b.active = v),
      (r) => r.active,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        { parent: (r) => r.supplierId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.supplierId),
      );
    })
    .lazy((qb) => ProductMapping.applyConditions(qb))
    .build();

  static orderingOf(): SortKey<ProductRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (a collection of products filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Product, ProductRow>): void {
    qb.addCriterion('productId', (r) => r.id)
      .addCriterion('categoryId', (r) => r.categoryId)
      .addCriterion('supplierId', (r) => r.supplierId)
      .addCriterion('sku', (r) => r.sku)
      .addCriterion('ean', (r) => r.ean)
      .addCriterion('name', (r) => translated(r, 'name'))
      .addCriterion('active', (r) => r.active);
  }
}
