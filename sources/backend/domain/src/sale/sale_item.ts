/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Sale } from './sale';

/**
 * An item of a sale (child of `Sale`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class SaleItem {
  declare sale?: Sale;
  /** Position in the list, from 1. */
  declare position?: number;
  declare kind?: 'product' | 'service';
  /** The product or the service (by `kind`). */
  declare refId?: number;
  declare quantity?: number;
  /** In cents. */
  declare price?: number;
  /** In cents. */
  declare discount?: number;
}
