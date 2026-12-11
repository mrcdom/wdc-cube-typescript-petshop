/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Pet } from './pet';
import type { FileRecord } from '../file_record/file_record';

/**
 * A photo of a pet (child of `Pet`, owned: written with the pet).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class PetPhoto {
  declare pet?: Pet;
  /** Position in the list, from 1. */
  declare position?: number;
  declare file?: FileRecord;
}
