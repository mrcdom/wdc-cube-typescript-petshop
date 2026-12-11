/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/pets/list`: the filters (from the concept), the page and the pets as cards or grid.
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { AnimalSize } from '../../../../../domain/index';
import type { PetCardScope } from '../pet-card.scope';
import { SIZE_CODES, SIZE_LABELS, SPECIES_IDS, SPECIES_LABELS, type SpeciesId } from '../pet-vocabulary';
import type { PetListView } from '../pets.key';

/** Pets per page. */
export const PET_PAGE_SIZE = 25 as const;

/** Pets screen (`/store/pets/list`). */
@Observable
export class PetListScope extends Scope {
  /** What the search shows while typing (mirror of the typing). */
  @observe() searchText = '';
  /** The applied search (from the address). */
  @observe() search?: string;
  @observe() species?: SpeciesId;
  @observe() size?: AnimalSize;
  @observe() page = 1;
  @observe() view: PetListView = 'cards';
  @observe() pets: PetCardScope[] = [];
  @observe() total = 0;
  @observe() loading = false;
  @observe() error?: string;
  /** The profile can register pets. */
  @observe() canCreate = false;

  /** Pets per page. */
  readonly pageSize = PET_PAGE_SIZE;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  onSearch = Scope.ASYNC_ACTION;
  /** Species (`undefined` = all). */
  onSpecies = Scope.ASYNC_ACTION_ONE<SpeciesId | undefined>();
  /** Size (`undefined` = all). */
  onSize = Scope.ASYNC_ACTION_ONE<AnimalSize | undefined>();
  /** Page (from 1). */
  onPage = Scope.ASYNC_ACTION_NUMBER;
  /** Cards or grid. */
  onView = Scope.ASYNC_ACTION_ONE<PetListView>();
  onClearFilters = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;
  /** Registers a pet (the customer is chosen in the registration). */
  onNew = Scope.ASYNC_ACTION;

  /** Species choices, with "All" in front. */
  get speciesOptions(): { code: SpeciesId | undefined; label: string }[] {
    return [{ code: undefined, label: t('pets.list.allSpecies') }, ...SPECIES_IDS.map((code) => ({ code, label: SPECIES_LABELS[code] }))];
  }

  get speciesIndex(): number {
    return this.species ? SPECIES_IDS.indexOf(this.species) + 1 : 0;
  }

  /** Size choices, with "All" in front. */
  get sizeOptions(): { code: AnimalSize | undefined; label: string }[] {
    return [{ code: undefined, label: t('pets.list.allSizes') }, ...SIZE_CODES.map((code) => ({ code, label: SIZE_LABELS[code] }))];
  }

  get sizeIndex(): number {
    return this.size ? SIZE_CODES.indexOf(this.size) + 1 : 0;
  }

  get filtered(): boolean {
    return !!this.search || !!this.species || !!this.size;
  }

  /** "3.600 pets". */
  get countLabel(): string {
    if (this.loading && this.pets.length === 0) return t('pets.loading');
    return t('pets.list.count', { count: this.total, total: I18n.INSTANCE.number(this.total) });
  }
}
