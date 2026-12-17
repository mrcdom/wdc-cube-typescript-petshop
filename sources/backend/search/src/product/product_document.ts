/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockStatus } from 'petshop-shared-api';
import type { ProductLevel } from './product_level';

/**
 * A product as the index stores it (one document per product, the `products` index), written from SQL in the three
 * languages (`ProductIndexer`). The texts in each language are read with the fallbacks applied (an empty translation
 * is the default's text); each one's sort key (`sortKey`, the stored `*_sort` columns' rule) and search text
 * (`Words.fold`, the generated `*_search` columns' rule) are kept beside it, absent where the text is empty, as SQL
 * keeps `NULL`. Each language reads it through its own mapping (`ProductEntry`).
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
  supplierName?: string;

  nameEn?: string;
  namePt?: string;
  nameIt?: string;
  lineEn?: string;
  linePt?: string;
  lineIt?: string;

  nameSortEn?: string;
  nameSortPt?: string;
  nameSortIt?: string;
  skuSort?: string;
  categorySortEn?: string;
  categorySortPt?: string;
  categorySortIt?: string;
  supplierSort?: string;

  nameSearchEn?: string;
  nameSearchPt?: string;
  nameSearchIt?: string;
  skuSearch?: string;
  eanSearch?: string;
  categorySearchEn?: string;
  categorySearchPt?: string;
  categorySearchIt?: string;

  /** One per unit. */
  levels?: ProductLevel[];
  /** The stored totals of every unit (`stock_total`, `minimum_total`) and their status. */
  stockTotal?: number;
  minimumTotal?: number;
  status?: StockStatus;
  alert?: boolean;
}
