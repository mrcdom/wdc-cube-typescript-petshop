/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Ficha do pet (genérica: aberta em Pets e dentro da ficha do tutor). O cabeçalho e as abas; cada aba é um scope
 * próprio, desenhado abaixo.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import {
  MedicalNoteScope,
  PetDataTabScope,
  PetNotesTabScope,
  PetPedigreeTabScope,
  PetPhotosTabScope,
  PetRecordScope,
  PetSummaryTabScope,
  PetVaccinesTabScope,
  PetWeightTabScope,
} from 'petshop-frontend-presentation/pet-record';
import { PetRecordView } from './v-pet-record/v-pet-record';
import { PetSummaryTabView } from './v-pet-record/v-pet-summary-tab';
import { PetDataTabView } from './v-pet-record/v-pet-data-tab';
import { PetVaccinesTabView } from './v-pet-record/v-pet-vaccines-tab';
import { PetNotesTabView } from './v-pet-record/v-pet-notes-tab';
import { MedicalNoteView } from './v-pet-record/v-medical-note';
import { PetWeightTabView } from './v-pet-record/v-pet-weight-tab';
import { PetPedigreeTabView } from './v-pet-record/v-pet-pedigree-tab';
import { PetPhotosTabView } from './v-pet-record/v-pet-photos-tab';
import './pet-record.css';

export { PetRecordView } from './v-pet-record/v-pet-record';
export { PetSummaryTabView } from './v-pet-record/v-pet-summary-tab';
export { PetDataTabView } from './v-pet-record/v-pet-data-tab';
export { PetVaccinesTabView } from './v-pet-record/v-pet-vaccines-tab';
export { PetNotesTabView } from './v-pet-record/v-pet-notes-tab';
export { MedicalNoteView } from './v-pet-record/v-medical-note';
export { PetWeightTabView } from './v-pet-record/v-pet-weight-tab';
export { PetPedigreeTabView } from './v-pet-record/v-pet-pedigree-tab';
export { PetPhotosTabView } from './v-pet-record/v-pet-photos-tab';

/** Registra as views da ficha do pet. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(PetRecordScope, PetRecordView);
  rv(PetSummaryTabScope, PetSummaryTabView);
  rv(PetDataTabScope, PetDataTabView);
  rv(PetVaccinesTabScope, PetVaccinesTabView);
  rv(PetNotesTabScope, PetNotesTabView);
  rv(MedicalNoteScope, MedicalNoteView);
  rv(PetWeightTabScope, PetWeightTabView);
  rv(PetPedigreeTabScope, PetPedigreeTabView);
  rv(PetPhotosTabScope, PetPhotosTabView);
}
