/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Pet } from './pet';

/**
 * A weighing of a pet (child of `Pet`, owned: written with the pet).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class PetWeight {
  declare pet?: Pet;
  /** Position in the list, from 1. */
  declare position?: number;
  /** `YYYY-MM-DD`. */
  declare date?: string;
  declare grams?: number;
}
