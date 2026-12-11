/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's items (child table `sale_items`, owned by the sale: no repository of its own; read through
 * the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { SaleItem } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { EN_SALE_ITEM, type EnSaleItem } from './en_sale_item';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { SaleRepositoryImpl } from './sale_repository_impl';

const kindOf = (text: string) => (text === 'product' || text === 'service' ? text : null);

export class SaleItemMapping {
  static readonly QUERY: JsonQuery<SaleItem, EnSaleItem> = new JsonQueryBuilder<SaleItem, EnSaleItem>()
    .setAlias('si')
    .setBeanFactory(() => new SaleItem())
    .setTableFactory((alias) => EN_SALE_ITEM.as(alias))
    .setOrdering((t) => SaleItemMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addEnm(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v),
      'product',
      kindOf,
      (t) => t.KIND,
    )
    .addI64(
      'refId',
      (b) => b.refId,
      (b, v) => (b.refId = v),
      (t) => t.REF_ID,
    )
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (t) => t.QUANTITY,
    )
    .addI32(
      'price',
      (b) => b.price,
      (b, v) => (b.price = v),
      (t) => t.PRICE,
    )
    .addI32(
      'discount',
      (b) => b.discount,
      (b, v) => (b.discount = v),
      (t) => t.DISCOUNT,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'sale',
        (b) => b.sale,
        (b, v) => (b.sale = v),
        SaleRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SALE_ID)),
        (key) => key.addI64('id', (t) => t.SALE_ID),
      );
      // the item's product or service, by kind (no key shortcut: `ref_id` is the key only for the item's kind)
      qb.addBeanField(
        'product',
        (b) => b.product,
        (b, v) => (b.product = v),
        ProductRepositoryImpl.QUERY,
        (cq) =>
          cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().REF_ID), cq.getSuperTable().KIND.eq('product'), ProductRepositoryImpl.applyConditions(cq)),
      );
      qb.addBeanField(
        'service',
        (b) => b.service,
        (b, v) => (b.service = v),
        ServiceRepositoryImpl.QUERY,
        (cq) =>
          cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().REF_ID), cq.getSuperTable().KIND.eq('service'), ServiceRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnSaleItem): SortField[] {
    return [t.POS.asc()];
  }
}
