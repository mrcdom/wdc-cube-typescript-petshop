/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Breed } from '../breed/breed';

/**
 * A species (`dog`, `cat`...). Text key.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Species {
  declare id?: string;
  /** Translatable. */
  declare name?: string;
  declare breeds?: Breed[];
}
