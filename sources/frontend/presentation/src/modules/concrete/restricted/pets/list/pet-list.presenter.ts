/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/pets/list`: the network's pets as cards (or grid), with search, species, size and
 * page. The filters belong to the concept: the list changes the state, hands it back with `moveTo` and calls
 * `updateHistory` (concept pattern). Beside the page, the filters' counts (the facets: each species' and each size's
 * pets under the other filters), asked for only when the filters change, the newest winning; a failure drops the
 * counts, never the list.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { reuseRows, type AnimalSize, type Page } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import { PetDetailKeys } from '../detail/pet-detail.key';
import { petCardOf } from '../pet-card';
import { todayIso, type SpeciesId } from '../pet-vocabulary';
import type { PetListView } from '../pets.key';
import type { PetsPresenter, PetsWhere } from '../pets.presenter';
import { PetListKeys } from './pet-list.key';
import { PET_PAGE_SIZE, PetListScope } from './pet-list.scope';
import { PetFacetsGet, PetQuery, type PetFacets, type PetRow } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';

/** Wait for the typing before searching. */
const TYPING_DELAY = 400;

/** Profiles that register pets. */
const WRITERS = ['manager', 'receptionist', 'veterinarian'];

/** What defines the page at hand (the view does not change the data). */
const signatureOf = (where: PetsWhere) => JSON.stringify([where.search, where.species, where.size, where.page]);

/** What the facets depend on: the filters (not the page or the view). */
const facetsSignatureOf = (where: PetsWhere) => JSON.stringify([where.search, where.species, where.size]);

/** Pet list. */
export class PetListPresenter extends CubePresenter<RootPresenter, PetListScope> {
  private concept: PetsPresenter | undefined;
  private pending = 0;
  private loadedFor: string | undefined;
  /** The filters whose facets are in hand (or on the way); their ticket (rule 6). */
  private facetsFor: string | undefined;
  private facetsPending = 0;
  private rawRows = new Map<number, PetRow>();
  private typingTimer: ReturnType<typeof setTimeout> | undefined;
  private searchNow: () => Promise<void> = async () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new PetListScope()),
    );
  }

  override release(): void {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PetListKeys(this.app, intent);
    // on every call: the level above decides the concept (and the slot, used straight from the keys) (rule 1)
    this.concept = keys.concept;
    if (initialization) {
      this.searchNow = this.action(this.onSearch);
      this.scope.onSearch = this.searchNow;
      this.scope.onSyncSearch = (text) => this.onSyncSearch(text);
      this.scope.onSpecies = this.action(this.onSpecies);
      this.scope.onSize = this.action(this.onSize);
      this.scope.onPage = this.action(this.onPage);
      this.scope.onView = this.action(this.onView);
      this.scope.onClearFilters = this.action(this.onClearFilters);
      this.scope.onRetry = this.action(this.onRetry);
      this.scope.onNew = this.action(this.onNew);
      this.scope.canCreate = WRITERS.includes(this.app.session?.user.profile ?? '');
    }
    const where: PetsWhere = { search: keys.search, species: keys.species, size: keys.size, page: keys.page, view: keys.view };
    this.show(where);
    keys.parentSlot(this.scope);
    if (signatureOf(where) !== this.loadedFor) {
      this.afterCommit(() => {
        this.reloadFacets(where);
        const token = this.begin(where);
        return this.deliver(
          this.query(where),
          (page) => this.apply(token, page),
          (caught) => this.fail(token, caught),
        );
      });
    }
    return true;
  }

  // :: Actions

  protected onSyncSearch(text: string): void {
    untracked(() => (this.scope.searchText = text));
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = setTimeout(() => {
      this.typingTimer = undefined;
      void this.searchNow();
    }, TYPING_DELAY);
  }

  protected async onSearch(): Promise<void> {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    this.typingTimer = undefined;
    const search = this.scope.searchText.trim().slice(0, 80) || undefined;
    if (search === this.scope.search) return;
    await this.moveTo({ ...this.where(), search, page: 1 });
  }

  protected async onSpecies(species: SpeciesId | undefined): Promise<void> {
    if (species === this.scope.species) return;
    await this.moveTo({ ...this.where(), species, page: 1 });
  }

  protected async onSize(size: AnimalSize | undefined): Promise<void> {
    if (size === this.scope.size) return;
    await this.moveTo({ ...this.where(), size, page: 1 });
  }

  protected async onPage(page: number): Promise<void> {
    const wanted = Math.max(1, Math.trunc(page) || 1);
    if (wanted === this.scope.page) return;
    await this.moveTo({ ...this.where(), page: wanted });
  }

  protected async onView(view: PetListView): Promise<void> {
    if (view === this.scope.view) return;
    // only the view: the data at hand serves (no reload)
    const where = { ...this.where(), view };
    this.show(where);
    this.concept?.moveTo(where);
    this.updateHistory();
  }

  protected async onClearFilters(): Promise<void> {
    untracked(() => (this.scope.searchText = ''));
    await this.moveTo({ ...this.where(), search: undefined, species: undefined, size: undefined, page: 1 });
  }

  protected async onRetry(): Promise<void> {
    await this.reload(this.where());
  }

  protected async onNew(): Promise<void> {
    const keys = new PetDetailKeys(this.app);
    keys.petId = undefined; // no pet: registering a new one
    keys.recordTab = undefined;
    await keys.flip();
  }

  // :: State

  private where(): PetsWhere {
    const s = this.scope;
    return { search: s.search, species: s.species, size: s.size, page: s.page, view: s.view };
  }

  private show(where: PetsWhere): void {
    // what comes from the address (or the state) is part of the trip: in the journal (a failed flip gives it back)
    if (where.search !== this.scope.search || !this.scope.searchText) this.scope.searchText = where.search ?? '';
    this.scope.search = where.search;
    this.scope.species = where.species;
    this.scope.size = where.size;
    this.scope.page = where.page;
    this.scope.view = where.view;
  }

  private async moveTo(where: PetsWhere): Promise<void> {
    this.show(where);
    this.concept?.moveTo(where);
    this.updateHistory(); // same place: state + updateHistory (rule 7)
    await this.reload(where);
  }

  // :: Loading

  private query(where: PetsWhere): Promise<Page<PetRow>> {
    return new PetQuery({
      search: where.search || undefined,
      species: where.species || undefined,
      animalSize: where.size || undefined,
      page: Math.max(0, where.page - 1),
      size: PET_PAGE_SIZE,
      sort: [{ field: 'name', desc: false }],
    })
      .run(apiSession())
      .then((o) => o.page);
  }

  private begin(where: PetsWhere): number {
    this.loadedFor = signatureOf(where);
    this.scope.loading = true;
    return ++this.pending;
  }

  /**
   * Requests the facets of the filters, unless those are in hand (or on the way): beside the page, through the queue,
   * the newest winning. A failure drops the counts (the filters show none), never the list.
   */
  private reloadFacets(where: PetsWhere): void {
    const signature = facetsSignatureOf(where);
    if (signature === this.facetsFor) return;
    this.facetsFor = signature;
    const token = ++this.facetsPending;
    const answer = new PetFacetsGet({ search: where.search || undefined, species: where.species || undefined, animalSize: where.size || undefined })
      .run(apiSession())
      .then((outcome) => outcome.facets);
    void this.deliver(
      answer,
      (facets: PetFacets) => {
        if (token !== this.facetsPending) return; // lost the race: stays quiet
        this.scope.facets = facets;
      },
      () => {
        if (token !== this.facetsPending) return;
        this.facetsFor = undefined;
        this.scope.facets = undefined;
      },
    );
  }

  private async reload(where: PetsWhere): Promise<void> {
    this.reloadFacets(where);
    const token = this.begin(where);
    try {
      this.apply(token, await this.query(where));
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, page: Page<PetRow>): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    this.scope.error = undefined;
    this.scope.total = page.total;
    // the API may correct the page (above the last): the list follows what came, and the address is corrected in place
    const served = page.page + 1;
    if (served !== this.scope.page && page.total > 0) {
      this.scope.page = served;
      this.loadedFor = signatureOf(this.where());
      this.concept?.moveTo(this.where());
      this.updateHistory({ replace: true });
    }
    this.rawRows = new Map(page.items.map((row) => [row.id, row]));
    const today = todayIso();
    this.scope.pets = reuseRows(
      this.scope.pets,
      page.items,
      (row) => row.id,
      (row, reuse) => petCardOf(row, reuse, this, (pet) => this.action(() => this.open(pet.id)), today),
    );
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('pets.list.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private async open(petId: number): Promise<void> {
    const keys = new PetDetailKeys(this.app); // from the state: the list comes back filtered
    keys.petId = petId;
    keys.recordTab = undefined;
    keys.pet = this.rawRows.get(petId); // attribute: the record shows the header without waiting
    await keys.flip();
  }
}
