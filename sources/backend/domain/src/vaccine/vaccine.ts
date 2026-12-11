/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Pet } from '../pet/pet';

/**
 * A vaccine applied to a pet.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Vaccine {
  declare id?: number;
  declare pet?: Pet;
  /** Translatable. */
  declare name?: string;
  /** `YYYY-MM-DD`. */
  declare date?: string;
  declare batch?: string;
  /** Next dose, `YYYY-MM-DD`; absent when none. */
  declare next?: string;
}
