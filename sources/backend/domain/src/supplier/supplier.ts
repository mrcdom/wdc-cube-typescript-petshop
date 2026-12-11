/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product } from '../product/product';

/**
 * A supplier.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Supplier {
  declare id?: number;
  declare name?: string;
  declare cnpj?: string;
  /** A JSON value. */
  declare contacts?: { name: string; phone: string; email: string }[];
  declare leadDays?: number;
  declare products?: Product[];
}
