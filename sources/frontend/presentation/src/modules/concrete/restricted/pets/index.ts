/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `pets` (subcaminho do pacote).
 */
export { PetsKeys, PET_VIEWS, type PetListView } from './pets.key';
export { PetsPresenter, type PetsWhere } from './pets.presenter';
export { PetsScope } from './pets.scope';
export type {
  BreedRow,
  MedicalNoteRow,
  Pedigree,
  PedigreeChild,
  PedigreeNode,
  PetFields,
  PetRow,
  SpeciesRow,
  UploadedFile,
  VaccineFields,
} from 'petshop-shared-api';
export {
  ageLabel,
  SEX_LABELS,
  SIZE_CODES,
  SIZE_LABELS,
  SIZE_SHORT_LABELS,
  SPECIES_IDS,
  SPECIES_LABELS,
  speciesLabel,
  todayIso,
  weightLabel,
  type SpeciesId,
} from './pet-vocabulary';
export { PetCardScope } from './pet-card.scope';
export { PetListKeys } from './list/pet-list.key';
export { PetListPresenter } from './list/pet-list.presenter';
export { PET_PAGE_SIZE, PetListScope } from './list/pet-list.scope';
export { PetDetailKeys } from './detail/pet-detail.key';
export { PetDetailPresenter } from './detail/pet-detail.presenter';
