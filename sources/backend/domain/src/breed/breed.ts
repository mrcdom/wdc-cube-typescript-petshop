/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Species } from '../species/species';

/**
 * A breed of a species.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Breed {
  declare id?: number;
  declare species?: Species;
  /** Translatable. */
  declare group?: string;
  /** Translatable. */
  declare name?: string;
  /** Typical size (seed reference; not in the API). */
  declare size?: string;
}
