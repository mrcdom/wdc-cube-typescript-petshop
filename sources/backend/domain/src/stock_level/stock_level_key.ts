/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
/**
 * Stock key: product × unit (one level per product in each unit); in SQL, a composite primary key.
 */
export interface StockLevelKey {
  productId: number;
  unitId: number;
}
