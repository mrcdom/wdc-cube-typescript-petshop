/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/pets/lista`: os filtros (do conceito), a página e os pets em cartões ou em grade.
 */
import { I18n, t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import type { AnimalSize } from '../../../../../domain/index';
import type { PetCardScope } from '../pet-card.scope';
import { SIZE_CODES, SIZE_LABELS, SPECIES_IDS, SPECIES_LABELS, type SpeciesId } from '../pet-vocabulary';
import type { PetListView } from '../pets.key';

/** Pets por página. */
export const PET_PAGE_SIZE = 25 as const;

/** Tela pets (`/loja/pets/lista`). */
@Observable
export class PetListScope extends Scope {
  /** O que a busca mostra enquanto se digita (espelho da digitação). */
  @observe() searchText = '';
  /** A busca aplicada (do endereço). */
  @observe() search?: string;
  @observe() species?: SpeciesId;
  @observe() size?: AnimalSize;
  @observe() page = 1;
  @observe() view: PetListView = 'cartoes';
  @observe() pets: PetCardScope[] = [];
  @observe() total = 0;
  @observe() loading = false;
  @observe() error?: string;
  /** O perfil pode cadastrar pets. */
  @observe() canCreate = false;

  /** Pets por página. */
  readonly pageSize = PET_PAGE_SIZE;

  onSyncSearch = Scope.SYNC_ACTION_STRING;
  onSearch = Scope.ASYNC_ACTION;
  /** Espécie (`undefined` = todas). */
  onSpecies = Scope.ASYNC_ACTION_ONE<SpeciesId | undefined>();
  /** Porte (`undefined` = todos). */
  onSize = Scope.ASYNC_ACTION_ONE<AnimalSize | undefined>();
  /** Página (a partir de 1). */
  onPage = Scope.ASYNC_ACTION_NUMBER;
  /** Cartões ou grade. */
  onView = Scope.ASYNC_ACTION_ONE<PetListView>();
  onClearFilters = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;
  /** Cadastra um pet (o tutor é escolhido no cadastro). */
  onNew = Scope.ASYNC_ACTION;

  /** Escolhas de espécie, com "Todas" na frente. */
  get speciesOptions(): { code: SpeciesId | undefined; label: string }[] {
    return [{ code: undefined, label: t('pets.list.allSpecies') }, ...SPECIES_IDS.map((code) => ({ code, label: SPECIES_LABELS[code] }))];
  }

  get speciesIndex(): number {
    return this.species ? SPECIES_IDS.indexOf(this.species) + 1 : 0;
  }

  /** Escolhas de porte, com "Todos" na frente. */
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
