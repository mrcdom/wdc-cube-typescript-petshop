/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product } from '../product/product';
import type { Unit } from '../unit/unit';

/**
 * The stock of a product in a unit. Key: product × unit.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class StockLevel {
  declare product?: Product;
  declare unit?: Unit;
  declare quantity?: number;
  declare minimum?: number;
  declare batch?: string;
  /** `YYYY-MM-DD`; absent when none. */
  declare expires?: string;
}
