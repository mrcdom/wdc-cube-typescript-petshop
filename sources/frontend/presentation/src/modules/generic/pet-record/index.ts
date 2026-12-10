/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública do genérico pet-record.
 */
export {
  PET_RECORD_TABS,
  type PetRecordHost,
  type PetRecordKeys,
  type PetRecordMount,
  type PetRecordTab,
} from './pet-record.contract';
export { PetRecordPresenter } from './pet-record.presenter';
export { PET_RECORD_TAB_LABELS, PetRecordScope } from './pet-record.scope';
export type { PetRecordTabPresenter } from './pet-record-tab';
export { dateOfIso, isoOfDate } from './tabs/pet-dates';
export { ALLERGIES_MAX, PetDataTabScope, type BreedChoice } from './tabs/pet-data-tab.scope';
export { MedicalNoteScope, PetNotesTabScope, type AttachmentItem } from './tabs/pet-notes-tab.scope';
export { PetPedigreeTabScope, type OffspringItem, type PedigreeItem } from './tabs/pet-pedigree-tab.scope';
export { PetPhotosTabScope, type PhotoItem } from './tabs/pet-photos-tab.scope';
export { PetSummaryTabScope, type SummaryItem } from './tabs/pet-summary-tab.scope';
export { nextDose } from './tabs/pet-summary-tab.presenter';
export { doseStatus } from './tabs/pet-vaccines-tab.presenter';
export { PetVaccinesTabScope, VaccineRowScope, type DoseStatus, type VaccineInput } from './tabs/pet-vaccines-tab.scope';
export { PetWeightTabScope, type WeightPoint } from './tabs/pet-weight-tab.scope';
export { weightPoints } from './tabs/pet-weight-tab.presenter';
