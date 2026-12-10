/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `pets` (subcaminho do pacote).
 */
export { PetsKeys, PET_VIEWS, type PetListView } from './pets.key';
export { PetsPresenter, type PetsWhere } from './pets.presenter';
export { PetsScope } from './pets.scope';
export {
  PetsApi,
  type BreedRow,
  type MedicalNoteRow,
  type Pedigree,
  type PedigreeChild,
  type PedigreeNode,
  type PetFields,
  type PetQuery,
  type PetRow,
  type SpeciesRow,
  type UploadedFile,
  type VaccineFields,
} from './pets.api';
export {
  ageLabel,
  SEX_LABELS,
  SIZE_CODES,
  SIZE_LABELS,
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
