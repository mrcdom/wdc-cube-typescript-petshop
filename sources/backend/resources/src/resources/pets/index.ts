/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Assunto `pets` no servidor: os Resources de pets, vacinas, prontuário, fotos, genealogia, espécies e raças.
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

/** Os Resources do assunto, na ordem de busca do roteador. */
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
