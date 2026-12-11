/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a sale's items (child table `sale_items`, owned by the sale: no repository of its own; read through
 * the sale's projection, written by `SaleRepositoryImpl` in cascade).
 */
import { SALE_ITEM_KINDS, SaleItem } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { EN_SALE_ITEM, type EnSaleItem } from './en_sale_item';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { SaleRepositoryImpl } from './sale_repository_impl';

const kindOf = (text: string) => (text === 'product' || text === 'service' ? text : null);

export class SaleItemMapping {
  // prettier-ignore
  static readonly QUERY: JsonQuery<SaleItem, EnSaleItem> = new JsonQueryBuilder<SaleItem, EnSaleItem>()
    .setAlias('si')
    .setBeanFactory(() => new SaleItem())
    .setTableFactory((alias) => EN_SALE_ITEM.as(alias))
    .setOrdering((t) => SaleItemMapping.orderingOf(t))
    .addI32('position', (t) => t.POS)
    .addEnm('kind',     SALE_ITEM_KINDS, (t) => t.KIND)
    .addI64('refId',    (t) => t.REF_ID)
    .addI32('quantity', (t) => t.QUANTITY)
    .addI32('price',    (t) => t.PRICE)
    .addI32('discount', (t) => t.DISCOUNT)
    .lazy((qb) => qb
      .addBeanField('sale',    SaleRepositoryImpl.QUERY,    (cq) => cq.child.ID.eq(cq.parent.SALE_ID),                                        SaleRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.SALE_ID))
      // the item's product or service, by kind (no key shortcut: `ref_id` is the key only for the item's kind)
      .addBeanField('product', ProductRepositoryImpl.QUERY, (cq) => cq.where(cq.child.ID.eq(cq.parent.REF_ID), cq.parent.KIND.eq('product')), ProductRepositoryImpl.applyConditions)
      .addBeanField('service', ServiceRepositoryImpl.QUERY, (cq) => cq.where(cq.child.ID.eq(cq.parent.REF_ID), cq.parent.KIND.eq('service')), ServiceRepositoryImpl.applyConditions))
    .build();

  /** The list order. */
  static orderingOf(t: EnSaleItem): SortField[] {
    return [t.POS.asc()];
  }
}
