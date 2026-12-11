/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CategoryAttribute } from './category_attribute';
import type { CategoryRelation } from './category_relation';

/**
 * A category of the product catalog (a tree).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Category {
  declare id?: number;
  declare parent?: Category;
  /** Translatable. */
  declare name?: string;
  /** In order (child table `category_attributes`). */
  declare attributes?: CategoryAttribute[];
  /** In order (child table `category_relations`). */
  declare relations?: CategoryRelation[];
  declare children?: Category[];
}
