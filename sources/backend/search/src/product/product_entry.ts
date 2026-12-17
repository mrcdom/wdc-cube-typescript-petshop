/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockStatus } from 'petshop-shared-api';
import type { ProductLevel } from './product_level';

/**
 * A product document as one language reads it (`productEntries(language)`): the texts of that language under their
 * plain names, as SQL reads its translated columns in the request's language.
 */
export interface ProductEntry {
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
  name?: string;
  line?: string;
  nameSort?: string;
  skuSort?: string;
  categorySort?: string;
  supplierSort?: string;
  nameSearch?: string;
  skuSearch?: string;
  eanSearch?: string;
  categorySearch?: string;
  levels?: ProductLevel[];
  stockTotal?: number;
  minimumTotal?: number;
  status?: StockStatus;
  alert?: boolean;
}
