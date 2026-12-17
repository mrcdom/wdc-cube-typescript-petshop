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
import type { PetFacets } from 'petshop-shared-api';

/** Pets per page. */
export const PET_PAGE_SIZE = 25 as const;

/** A filter's label with its count, when known ("Gato (812)"). */
function withCount(label: string, count: number | undefined): string {
  return count === undefined ? label : t('pets.list.withCount', { label, qty: I18n.INSTANCE.number(count) });
}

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
  /** Each species' and each size's pets under the other filters; `undefined` before them, or after a failure. */
  @observe() facets?: PetFacets;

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

  /** Species choices, with "All" in front, each with its pets under the other filters when known. */
  get speciesOptions(): { code: SpeciesId | undefined; label: string }[] {
    const counts = this.facets?.species;
    const all = counts?.reduce((sum, c) => sum + c.count, 0);
    return [
      { code: undefined, label: withCount(t('pets.list.allSpecies'), all) },
      ...SPECIES_IDS.map((code) => ({ code, label: withCount(SPECIES_LABELS[code], counts && (counts.find((c) => c.id === code)?.count ?? 0)) })),
    ];
  }

  get speciesIndex(): number {
    return this.species ? SPECIES_IDS.indexOf(this.species) + 1 : 0;
  }

  /** Size choices, with "All" in front, each with its pets under the other filters when known. */
  get sizeOptions(): { code: AnimalSize | undefined; label: string }[] {
    const counts = this.facets?.sizes;
    const all = counts?.reduce((sum, c) => sum + c.count, 0);
    return [
      { code: undefined, label: withCount(t('pets.list.allSizes'), all) },
      ...SIZE_CODES.map((code) => ({ code, label: withCount(SIZE_LABELS[code], counts && (counts.find((c) => c.size === code)?.count ?? 0)) })),
    ];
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
