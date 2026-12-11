/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `stock` subject on the server: the Resources for stock, movements and inventory (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { InventoryCreateResource } from './InventoryCreateResource';
import { StockLevelUpdateResource } from './StockLevelUpdateResource';
import { StockMovementCreateResource } from './StockMovementCreateResource';
import { StockMovementQueryResource } from './StockMovementQueryResource';
import { StockQueryResource } from './StockQueryResource';

export { InventoryCreateResource, StockLevelUpdateResource, StockMovementCreateResource, StockMovementQueryResource, StockQueryResource };

/** The subject's Resources, in the router's lookup order. */
export const STOCK_RESOURCES: readonly ResourceClass[] = [
  StockQueryResource,
  StockMovementQueryResource,
  StockMovementCreateResource,
  InventoryCreateResource,
  StockLevelUpdateResource,
];
