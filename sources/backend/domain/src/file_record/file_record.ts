/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { User } from '../user/user';

/**
 * An uploaded file (photo, attachment, logo); the content lives in the `FileStore`.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class FileRecord {
  declare id?: number;
  declare name?: string;
  declare type?: string;
  declare size?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  declare createdAt?: string;
  /** Who uploaded it (none for the seed's). */
  declare user?: User;
}
