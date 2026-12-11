/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
/**
 * Stock key: product × unit (one level per product in each unit). In memory the table stores by the numeric key
 * `stockKey(productId, unitId)` (the journal's, compatible with the previous one); in SQL, a composite primary key.
 */
export interface StockLevelKey {
  productId: number;
  unitId: number;
}
