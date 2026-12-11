/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { User } from '../user/user';

/**
 * A user's changed password (no record: the demo password applies). Key: the user's id.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Password {
  declare user?: User;
  declare hash?: string;
}
