/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockStatus } from 'petshop-shared-api';
import type { ProductLevel } from './product_level';

/**
 * A product as the index stores it (one document per product, the `products` index), written from SQL in the three
 * languages (`ProductIndexer`): only what the list, its panel and its search box search, filter, count and order by —
 * the row itself (the line, the supplier's name, the minimums) is read from SQL by key. The texts in each language are
 * read with the fallbacks applied (an empty translation is the default's text); the names and the SKU are searched on
 * their `fold` subfields, and each text the list orders by keeps its sort key (`sortKey`, the stored `*_sort` columns'
 * rule) beside it, absent where the text is empty, as SQL keeps `NULL`. Each language reads it through its own mapping
 * (`ProductEntry`).
 */
export interface ProductDocument {
  id?: number;
  sku?: string;
  ean?: string;
  tags?: string[];
  price?: number;
  cost?: number;
  active?: boolean;
  categoryId?: number;
  supplierId?: number;

  nameEn?: string;
  namePt?: string;
  nameIt?: string;

  nameSortEn?: string;
  nameSortPt?: string;
  nameSortIt?: string;
  skuSort?: string;
  categorySortEn?: string;
  categorySortPt?: string;
  categorySortIt?: string;
  supplierSort?: string;

  /** The category's name folded (`Words.fold`), in each language: the document holds no other name of it. */
  categorySearchEn?: string;
  categorySearchPt?: string;
  categorySearchIt?: string;

  /** One per unit. */
  levels?: ProductLevel[];
  /** The stored total of every unit (`stock_total`) and the status of the totals. */
  stockTotal?: number;
  status?: StockStatus;
  alert?: boolean;
}
