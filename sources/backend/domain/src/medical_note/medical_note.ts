/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Pet } from '../pet/pet';
import type { User } from '../user/user';

/**
 * A medical note of a pet.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class MedicalNote {
  declare id?: number;
  declare pet?: Pet;
  /** `YYYY-MM-DDTHH:MM`. */
  declare date?: string;
  /** The author. */
  declare vet?: User;
  /** HTML sanitized on input. Translatable. */
  declare html?: string;
  /** The attached files: a JSON value. */
  declare attachmentIds?: number[];
}
