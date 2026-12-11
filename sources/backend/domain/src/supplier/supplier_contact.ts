/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Supplier } from './supplier';

/**
 * A contact of a supplier (child of `Supplier`, owned: written with the supplier).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class SupplierContact {
  declare supplier?: Supplier;
  /** Position in the list, from 1. */
  declare position?: number;
  declare name?: string;
  /** Digits only; empty when none. */
  declare phone?: string;
  /** Empty when none. */
  declare email?: string;
}
