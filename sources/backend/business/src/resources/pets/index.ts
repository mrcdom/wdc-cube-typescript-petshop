/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `pets` subject on the server: the implementations for pets, vaccines, medical notes, photos, pedigree, species and breeds.
 */
import type { ApiImpl } from '../../rest/api-impl';
import { BreedQueryImpl } from './BreedQueryImpl';
import { MedicalNoteCreateImpl } from './MedicalNoteCreateImpl';
import { MedicalNoteQueryImpl } from './MedicalNoteQueryImpl';
import { PedigreeGetImpl } from './PedigreeGetImpl';
import { PetFacetsGetImpl } from './PetFacetsGetImpl';
import { PetCreateImpl } from './PetCreateImpl';
import { PetDeleteImpl } from './PetDeleteImpl';
import { PetGetImpl } from './PetGetImpl';
import { PetPhotoCreateImpl } from './PetPhotoCreateImpl';
import { PetQueryImpl } from './PetQueryImpl';
import { PetUpdateImpl } from './PetUpdateImpl';
import { SpeciesQueryImpl } from './SpeciesQueryImpl';
import { VaccineQueryImpl } from './VaccineQueryImpl';
import { VaccineReplaceImpl } from './VaccineReplaceImpl';

export {
  BreedQueryImpl,
  MedicalNoteCreateImpl,
  MedicalNoteQueryImpl,
  PedigreeGetImpl,
  PetCreateImpl,
  PetFacetsGetImpl,
  PetDeleteImpl,
  PetGetImpl,
  PetPhotoCreateImpl,
  PetQueryImpl,
  PetUpdateImpl,
  SpeciesQueryImpl,
  VaccineQueryImpl,
  VaccineReplaceImpl,
};

/** The subject's implementations, in the router's lookup order. */
export const PET_API: readonly ApiImpl[] = [
  new PetQueryImpl(),
  new PetFacetsGetImpl(),
  new PetGetImpl(),
  new PetCreateImpl(),
  new PetUpdateImpl(),
  new PetDeleteImpl(),
  new VaccineQueryImpl(),
  new VaccineReplaceImpl(),
  new MedicalNoteQueryImpl(),
  new MedicalNoteCreateImpl(),
  new PetPhotoCreateImpl(),
  new PedigreeGetImpl(),
  new SpeciesQueryImpl(),
  new BreedQueryImpl(),
];
