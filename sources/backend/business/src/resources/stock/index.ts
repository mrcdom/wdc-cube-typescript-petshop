/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `stock` subject on the server: the implementations for stock, movements and inventory (the table the worker router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { InventoryCreateImpl } from './InventoryCreateImpl';
import { StockLevelUpdateImpl } from './StockLevelUpdateImpl';
import { StockMovementCreateImpl } from './StockMovementCreateImpl';
import { StockMovementQueryImpl } from './StockMovementQueryImpl';
import { StockQueryImpl } from './StockQueryImpl';

export { InventoryCreateImpl, StockLevelUpdateImpl, StockMovementCreateImpl, StockMovementQueryImpl, StockQueryImpl };

/** The subject's implementations, in the router's lookup order. */
export const STOCK_API: readonly ApiImpl[] = [
  new StockQueryImpl(),
  new StockMovementQueryImpl(),
  new StockMovementCreateImpl(),
  new InventoryCreateImpl(),
  new StockLevelUpdateImpl(),
];
