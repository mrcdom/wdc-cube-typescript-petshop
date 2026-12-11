/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { AnimalSize } from 'petshop-shared-api';

/**
 * A service of the schedule (bath, grooming, consultation...).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Service {
  declare id?: number;
  declare category?: string;
  /** Translatable. */
  declare name?: string;
  declare minutes?: number;
  /** Price per size, in cents: a JSON value. */
  declare prices?: Record<AnimalSize, number>;
  declare color?: string;
}
