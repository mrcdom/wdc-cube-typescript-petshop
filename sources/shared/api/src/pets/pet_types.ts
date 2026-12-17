/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `pets` (resources `/pets` — vaccines, medical notes, photos, pedigree — and the taxonomy `/species`, `/breeds`):
 * the entities, the API rows, what gets saved and the errors common to the subject's actions.
 */
import { restError, RestErrors } from '../rest_error';
import type { FileLink } from '../files/file_types';

/** Animal size (also the key of the price table). */
export const SIZES = ['S', 'M', 'L', 'XL'] as const;
/** Animal size. */
export type AnimalSize = (typeof SIZES)[number];

/** The pet list's sortable fields. */
export const PET_SORT_FIELDS = ['id', 'name', 'customerName', 'speciesName', 'breedName', 'birth', 'size'] as const;

/**
 * The facets of the pet list (`/pets/facets`), each counted under the other filters: every species, in the order of
 * their names in the request's language, and the sizes, in the order of {@link SIZES} (a count of 0 kept).
 */
export interface PetFacets {
  /** The pets every filter selects (the list's total). */
  total: number;
  species: { id: string; count: number }[];
  sizes: { size: AnimalSize; count: number }[];
}

/** Species. */
export interface Species {
  id: string;
  name: string;
}

/** Breed. */
export interface Breed {
  id: number;
  speciesId: string;
  group: string;
  name: string;
}

/** Pet. */
export interface Pet {
  id: number;
  customerId: number;
  name: string;
  speciesId: string;
  breedId: number | null;
  size: AnimalSize;
  sex: 'M' | 'F';
  coat: string;
  birth: string | null;
  neutered: boolean;
  /** Weighings, in grams. */
  weights: { date: string; grams: number }[];
  photoIds: number[];
  mainPhotoId: number | null;
  fatherId: number | null;
  motherId: number | null;
  allergies: string;
}

/** Applied vaccine. */
export interface Vaccine {
  id: number;
  petId: number;
  name: string;
  date: string;
  batch: string;
  next: string | null;
}

/** Medical note. */
export interface MedicalNote {
  id: number;
  petId: number;
  date: string;
  vetId: number;
  /** HTML sanitized on input. */
  html: string;
  attachmentIds: number[];
}

/** The API's pet row: the record with the names of the customer, species and breed, and the photos' addresses. */
export type PetRow = Pet & {
  customerName: string;
  speciesName: string;
  breedName: string;
  /** The main photo (signed, `files/…`) or the generated portrait (`img/pet/…`), relative to the API base. */
  photoUrl: string;
  /** The uploaded photos, in the order of `photoIds`, with their signed addresses. */
  photos: FileLink[];
};

/** Medical note with the name of its author and the attachments' signed addresses (in the order of `attachmentIds`). */
export type MedicalNoteRow = MedicalNote & { vetName: string; attachments: FileLink[] };

/** Species with the counts (`/species`). */
export type SpeciesRow = Species & { breedCount: number; petCount: number };

/** Breed with the pet count (`/breeds`). */
export type BreedRow = Breed & { petCount: number };

/** Pedigree node (up to 3 generations above). */
export interface PedigreeNode {
  id: number;
  name: string;
  sex: 'M' | 'F';
  breedName: string;
  birth: string | null;
  /** The main photo (signed) or the generated portrait, relative to the API base. */
  photoUrl: string;
  father: PedigreeNode | null;
  mother: PedigreeNode | null;
}

/** Offspring in the pedigree. */
export interface PedigreeChild {
  id: number;
  name: string;
  sex: 'M' | 'F';
  birth: string | null;
  photoUrl: string;
}

/** The pet's pedigree: the pet, its ancestors and its offspring. */
export type Pedigree = PedigreeNode & { children: PedigreeChild[] };

/** Pet registration fields. */
export interface PetFields {
  customerId: number;
  name: string;
  speciesId: string;
  breedId: number | null;
  size: AnimalSize;
  sex: 'M' | 'F';
  coat: string;
  birth: string | null;
  neutered: boolean;
  allergies: string;
  weights?: { date: string; grams: number }[];
  photoIds?: number[];
  mainPhotoId?: number | null;
  fatherId?: number | null;
  motherId?: number | null;
}

/** Vaccine to save (without id: new). */
export interface VaccineFields {
  id?: number;
  name: string;
  date: string;
  batch: string;
  next: string | null;
}

/**
 * The subject's errors. The specific ones have a `reason`; field validation errors are the generic `RestErrors.Validation` (the
 * message says which field).
 */
export const PetErrors = {
  /** The pet does not exist. */
  NotFound: restError(404, 'not_found', 'pets.pet_not_found', 'pet does not exist'),
  /** The pet has visits and cannot be deleted. */
  InUse: restError(409, 'conflict', 'pets.pet_in_use', 'pet with visits'),
  /** Only a veterinarian or manager writes in the medical notes. */
  RecordVetOnly: restError(403, 'forbidden', 'pets.record_vet_only', 'medical notes only for veterinarian or manager'),
  /** Invalid field (customer, species, breed, parents, dates, weights, photos, vaccines, attachments): generic. */
  Invalid: RestErrors.Validation,
} as const;
