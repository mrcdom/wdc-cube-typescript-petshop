/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "Data" tab of the pet record: the registration (new or update).
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { AnimalSize } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';
import type { CustomerPickerScope } from '../../../../components/customer-picker/customer-picker.scope';
import { SIZE_CODES, SIZE_LABELS, SIZE_SHORT_LABELS, SPECIES_IDS, SPECIES_LABELS } from '../../../concrete/restricted/pets/pet-vocabulary';

/** Limit of the allergies (the view's counter shows "n/200"). */
export const ALLERGIES_MAX = 200;

/** A breed to choose. */
export interface BreedChoice {
  id: number;
  label: string;
}

/** "Data" tab. */
@Observable
export class PetDataTabScope extends Scope {
  @observe() isNew = false;
  @observe() readOnly = false;
  @observe() name = '';
  @observe() speciesId = '';
  @observe() breedId: number | null = null;
  @observe() breeds: BreedChoice[] = [];
  @observe() loadingBreeds = false;
  @observe() size: AnimalSize = 'M';
  @observe() sex: 'M' | 'F' = 'M';
  @observe() coat = '';
  /** Birth, ISO (`YYYY-MM-DD`), or empty. */
  @observe() birth = '';
  @observe() neutered = false;
  @observe() allergies = '';
  /** Fixed customer (registration in the customer record, or update): read-only. */
  @observe() customerLabel = '';
  /** Choice of the customer (registration without a fixed customer). */
  @observe() customerPicker?: CustomerPickerScope;
  @observe() customerId?: number;
  @observe() submitted = false;
  @observe() saving = false;
  @observe() dirty = false;
  /** Failure when saving (kept, rule 18). */
  @observe({ kept: true }) error?: string;

  onSyncName = Scope.SYNC_ACTION_STRING;
  /** Species by position in the choices. */
  onSyncSpecies = Scope.SYNC_ACTION_NUMBER;
  /** Breed by position in the choices (0 = no defined breed). */
  onSyncBreed = Scope.SYNC_ACTION_NUMBER;
  /** Size by position. */
  onSyncSize = Scope.SYNC_ACTION_NUMBER;
  onSyncSex = Scope.SYNC_ACTION_ONE<'M' | 'F'>();
  onSyncCoat = Scope.SYNC_ACTION_STRING;
  onSyncBirth = Scope.SYNC_ACTION_ONE<Date | null>();
  onSyncNeutered = Scope.SYNC_ACTION_BOOLEAN;
  onSyncAllergies = Scope.SYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;
  onCancel = Scope.ASYNC_ACTION;

  /** Species names, in order. */
  get speciesOptions(): string[] {
    return SPECIES_IDS.map((id) => SPECIES_LABELS[id]);
  }

  get speciesIndex(): number {
    return SPECIES_IDS.indexOf(this.speciesId as (typeof SPECIES_IDS)[number]);
  }

  /** Breed names, with "Sem raça definida" in front. */
  get breedOptions(): string[] {
    return [t('pets.data.noBreed'), ...this.breeds.map((breed) => breed.label)];
  }

  get breedIndex(): number {
    return this.breedId === null ? 0 : this.breeds.findIndex((breed) => breed.id === this.breedId) + 1;
  }

  /** Size names. */
  get sizeOptions(): string[] {
    return SIZE_CODES.map((code) => t('pets.data.sizeOption', { label: SIZE_LABELS[code], code: SIZE_SHORT_LABELS[code] }));
  }

  get sizeIndex(): number {
    return SIZE_CODES.indexOf(this.size);
  }

  /** Birth as a date (the date field works with `Date`). */
  get birthDate(): Date | null {
    return this.birth ? new Date(`${this.birth}T12:00:00`) : null;
  }

  get nameError(): string | undefined {
    return this.submitted && !this.name.trim() ? t('pets.data.nameRequired') : undefined;
  }

  get speciesError(): string | undefined {
    return this.submitted && !this.speciesId ? t('pets.data.speciesRequired') : undefined;
  }

  get customerError(): string | undefined {
    return this.submitted && this.isNew && this.customerId === undefined ? t('pets.data.ownerRequired') : undefined;
  }

  get birthError(): string | undefined {
    return this.birth && this.birth > Clock.INSTANCE.today() ? t('pets.data.birthFuture') : undefined;
  }

  /** Can save. */
  get valid(): boolean {
    return !!this.name.trim() && !!this.speciesId && (!this.isNew || this.customerId !== undefined) && !this.birthError;
  }
}
