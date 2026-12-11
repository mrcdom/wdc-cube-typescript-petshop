/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope da aba "Dados" da ficha do pet: o cadastro (novo ou alteração).
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { AnimalSize } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';
import type { CustomerPickerScope } from '../../../../components/customer-picker/customer-picker.scope';
import { SIZE_CODES, SIZE_LABELS, SIZE_SHORT_LABELS, SPECIES_IDS, SPECIES_LABELS } from '../../../concrete/restricted/pets/pet-vocabulary';

/** Limite das alergias (o contador da view mostra "n/200"). */
export const ALLERGIES_MAX = 200;

/** Uma raça para escolher. */
export interface BreedChoice {
  id: number;
  label: string;
}

/** Aba "Dados". */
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
  /** Nascimento, ISO (`AAAA-MM-DD`), ou vazio. */
  @observe() birth = '';
  @observe() neutered = false;
  @observe() allergies = '';
  /** Tutor fixo (cadastro na ficha do tutor, ou alteração): só para ler. */
  @observe() customerLabel = '';
  /** Escolha do tutor (cadastro sem tutor fixo). */
  @observe() customerPicker?: CustomerPickerScope;
  @observe() customerId?: number;
  @observe() submitted = false;
  @observe() saving = false;
  @observe() dirty = false;
  /** Failure when saving (kept, rule 18). */
  @observe({ kept: true }) error?: string;

  onSyncName = Scope.SYNC_ACTION_STRING;
  /** Espécie pela posição nas escolhas. */
  onSyncSpecies = Scope.SYNC_ACTION_NUMBER;
  /** Raça pela posição nas escolhas (0 = sem raça definida). */
  onSyncBreed = Scope.SYNC_ACTION_NUMBER;
  /** Porte pela posição. */
  onSyncSize = Scope.SYNC_ACTION_NUMBER;
  onSyncSex = Scope.SYNC_ACTION_ONE<'M' | 'F'>();
  onSyncCoat = Scope.SYNC_ACTION_STRING;
  onSyncBirth = Scope.SYNC_ACTION_ONE<Date | null>();
  onSyncNeutered = Scope.SYNC_ACTION_BOOLEAN;
  onSyncAllergies = Scope.SYNC_ACTION_STRING;
  onSave = Scope.ASYNC_ACTION;
  onCancel = Scope.ASYNC_ACTION;

  /** Nomes das espécies, na ordem. */
  get speciesOptions(): string[] {
    return SPECIES_IDS.map((id) => SPECIES_LABELS[id]);
  }

  get speciesIndex(): number {
    return SPECIES_IDS.indexOf(this.speciesId as (typeof SPECIES_IDS)[number]);
  }

  /** Nomes das raças, com "Sem raça definida" na frente. */
  get breedOptions(): string[] {
    return [t('pets.data.noBreed'), ...this.breeds.map((breed) => breed.label)];
  }

  get breedIndex(): number {
    return this.breedId === null ? 0 : this.breeds.findIndex((breed) => breed.id === this.breedId) + 1;
  }

  /** Nomes dos portes. */
  get sizeOptions(): string[] {
    return SIZE_CODES.map((code) => t('pets.data.sizeOption', { label: SIZE_LABELS[code], code: SIZE_SHORT_LABELS[code] }));
  }

  get sizeIndex(): number {
    return SIZE_CODES.indexOf(this.size);
  }

  /** Nascimento como data (o campo de data trabalha com `Date`). */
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

  /** Dá para salvar. */
  get valid(): boolean {
    return !!this.name.trim() && !!this.speciesId && (!this.isNew || this.customerId !== undefined) && !this.birthError;
  }
}
