/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Profile } from 'petshop-shared-api';
import type { UserUnit } from './user_unit';

/**
 * A user of the system (staff).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class User {
  declare id?: number;
  declare name?: string;
  declare login?: string;
  declare profile?: Profile;
  /** The units the user works in, in order (child table `user_units`). */
  declare units?: UserUnit[];
  declare initials?: string;
  declare hue?: number;
}
