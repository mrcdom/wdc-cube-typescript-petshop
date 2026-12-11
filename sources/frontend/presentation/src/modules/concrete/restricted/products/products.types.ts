/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Catalog types: the rows the API returns (from the contract, re-exported) and the summarized
 * supplier of the product record.
 */
export type { CategoryRow, ImportResult, ProductDetail, ProductDraft, ProductLevel, ProductRow, StockStatus, TagRow, TaskStatus } from 'petshop-shared-api';

/** Summarized supplier (choice in the product record). */
export interface SupplierOption {
  id: number;
  name: string;
}
