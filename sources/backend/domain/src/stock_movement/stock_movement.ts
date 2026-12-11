/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product } from '../product/product';
import type { Unit } from '../unit/unit';
import type { User } from '../user/user';

/**
 * A stock movement.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class StockMovement {
  declare id?: number;
  /** No foreign key: the product may be deleted. */
  declare product?: Product;
  declare unit?: Unit;
  declare kind?: 'in' | 'out' | 'adjustment';
  declare quantity?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  declare at?: string;
  declare user?: User;
}
