/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Category } from './category';

/**
 * A relation of a category with another (child of `Category`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class CategoryRelation {
  declare category?: Category;
  /** Position in the list, from 1. */
  declare position?: number;
  declare kind?: 'is_a' | 'compatible_with';
  declare target?: Category;
}
