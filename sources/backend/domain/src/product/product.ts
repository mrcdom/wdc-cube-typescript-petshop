/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Category } from '../category/category';
import type { Supplier } from '../supplier/supplier';
import type { StockLevel } from '../stock_level/stock_level';

/**
 * A product of the catalog.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Product {
  declare id?: number;
  declare sku?: string;
  declare ean?: string;
  /** Translatable. */
  declare name?: string;
  /** Translatable; absent when none. */
  declare line?: string;
  declare category?: Category;
  /** A JSON value. */
  declare tags?: string[];
  /** In cents. */
  declare price?: number;
  /** In cents. */
  declare cost?: number;
  declare supplier?: Supplier;
  declare active?: boolean;
  declare stockLevels?: StockLevel[];
  /** Derived, read-only: the sum of the quantities of the stock levels (of the criteria's unit, or of every unit). */
  declare stock?: number;
  /** Derived, read-only: the sum of the minimums of the stock levels (of the criteria's unit, or of every unit). */
  declare minimum?: number;
}
