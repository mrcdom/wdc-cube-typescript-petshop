/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * The chain's unit (branch).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Unit {
  declare id?: number;
  declare name?: string;
  declare city?: string;
  declare state?: string;
  declare lat?: number;
  declare long?: number;
  /** Opening hours per weekday (0 = Sunday), `null` closed: a JSON value, not a child table. */
  declare hours?: ([string, string] | null)[];
  /** Holidays (ISO dates): a JSON value. */
  declare holidays?: string[];
  /** Monthly sales goal, in cents. */
  declare monthlyGoal?: number;
}
