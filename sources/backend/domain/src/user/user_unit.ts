/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { User } from './user';
import type { Unit } from '../unit/unit';

/**
 * A unit of a user (child of `User`, owned: written with the user).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class UserUnit {
  declare user?: User;
  /** Position in the list, from 1. */
  declare position?: number;
  declare unit?: Unit;
}
