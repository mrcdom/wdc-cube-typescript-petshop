/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `pets` subject on the server: the Resources for pets, vaccines, medical notes, photos, pedigree, species and breeds.
 */
import type { ResourceClass } from '../../rest/resource';
import { BreedQueryResource } from './BreedQueryResource';
import { MedicalNoteCreateResource } from './MedicalNoteCreateResource';
import { MedicalNoteQueryResource } from './MedicalNoteQueryResource';
import { PedigreeGetResource } from './PedigreeGetResource';
import { PetCreateResource } from './PetCreateResource';
import { PetDeleteResource } from './PetDeleteResource';
import { PetGetResource } from './PetGetResource';
import { PetPhotoCreateResource } from './PetPhotoCreateResource';
import { PetQueryResource } from './PetQueryResource';
import { PetUpdateResource } from './PetUpdateResource';
import { SpeciesQueryResource } from './SpeciesQueryResource';
import { VaccineQueryResource } from './VaccineQueryResource';
import { VaccineReplaceResource } from './VaccineReplaceResource';

export {
  BreedQueryResource,
  MedicalNoteCreateResource,
  MedicalNoteQueryResource,
  PedigreeGetResource,
  PetCreateResource,
  PetDeleteResource,
  PetGetResource,
  PetPhotoCreateResource,
  PetQueryResource,
  PetUpdateResource,
  SpeciesQueryResource,
  VaccineQueryResource,
  VaccineReplaceResource,
};

/** The subject's Resources, in the router's lookup order. */
export const PET_RESOURCES: readonly ResourceClass[] = [
  PetQueryResource,
  PetGetResource,
  PetCreateResource,
  PetUpdateResource,
  PetDeleteResource,
  VaccineQueryResource,
  VaccineReplaceResource,
  MedicalNoteQueryResource,
  MedicalNoteCreateResource,
  PetPhotoCreateResource,
  PedigreeGetResource,
  SpeciesQueryResource,
  BreedQueryResource,
];
