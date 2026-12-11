/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { AnimalSize } from 'petshop-shared-api';
import type { Customer } from '../customer/customer';
import type { Species } from '../species/species';
import type { Breed } from '../breed/breed';
import type { FileRecord } from '../file_record/file_record';
import type { Vaccine } from '../vaccine/vaccine';
import type { MedicalNote } from '../medical_note/medical_note';
import type { PetWeight } from './pet_weight';
import type { PetPhoto } from './pet_photo';

/**
 * A pet.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Pet {
  declare id?: number;
  declare customer?: Customer;
  declare name?: string;
  declare species?: Species;
  declare breed?: Breed;
  declare size?: AnimalSize;
  declare sex?: 'M' | 'F';
  /** Translatable. */
  declare coat?: string;
  /** `YYYY-MM-DD`; absent when unknown. */
  declare birth?: string;
  declare neutered?: boolean;
  /** Weighings, in order (child table `pet_weights`). */
  declare weights?: PetWeight[];
  /** Uploaded photos, in order (child table `pet_photos`). */
  declare photos?: PetPhoto[];
  declare mainPhoto?: FileRecord;
  declare father?: Pet;
  declare mother?: Pet;
  /** Translatable. */
  declare allergies?: string;
  declare vaccines?: Vaccine[];
  declare medicalNotes?: MedicalNote[];
}
