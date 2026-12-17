/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/customers/list`: the customer grid on the server. The filters, the page and the order
 * belong to the concept (owner of the parameters): the list changes the state, hands it back to the concept with `moveTo` and
 * calls `updateHistory` — it has no `publishParameters` of its own (concept pattern). Beside the page, the filters'
 * counts (the facets: each situation's and each unit's customers under the other filters), asked for only when the
 * filters change, the newest winning; a failure drops the counts, never the grid.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { reuseRows, type Page, type SortTerm } from '../../../../../domain/index';
import type { RootPresenter } from '../../../../root.presenter';
import type { CustomersPresenter, CustomersWhere } from '../customers.presenter';
import { CUSTOMER_PAGE_SIZE, CUSTOMER_SORT_CODES, customerRowFields, customerSortToApi, type CustomerSortCode, type CustomerStatus } from '../customers-table';
import { CustomerDetailKeys } from '../detail/customer-detail.key';
import { CustomerListKeys } from './customer-list.key';
import { CustomerListScope, CustomerRowScope, type CustomerGridQuery } from './customer-list.scope';
import { CustomerNewKeys } from './new/customer-new.key';
import { CustomerFacetsGet, CustomerQuery, type CustomerFacets, type CustomerRow } from 'petshop-shared-api';
import { apiSession } from '../../../../../infra/index';

/** Wait for the typing before searching. */
const TYPING_DELAY = 400;

/** Profiles that register customers. */
const WRITERS = ['manager', 'receptionist'];

/** Signature of a query: the same signature, the same list (rule 17). */
const signatureOf = (where: CustomersWhere) => JSON.stringify([where.search, where.status, where.unit, where.page, where.sort]);

/** What the facets depend on: the filters (not the page or the order). */
const facetsSignatureOf = (where: CustomersWhere) => JSON.stringify([where.search, where.status, where.unit]);

/** Customer list. */
export class CustomerListPresenter extends CubePresenter<RootPresenter, CustomerListScope> {
  private concept: CustomersPresenter | undefined;
  /** Request ticket: only counts up (rule 6). */
  private pending = 0;
  /** The query of the list at hand (or in progress); `undefined` until the first response, or after a failure. */
  private loadedFor: string | undefined;
  /** The filters whose facets are in hand (or on the way); their ticket (rule 6). */
  private facetsFor: string | undefined;
  private facetsPending = 0;
  /** The raw rows of the last page (they go as an attribute to the record). */
  private rawRows = new Map<number, CustomerRow>();
  private typingTimer: ReturnType<typeof setTimeout> | undefined;
  private searchNow: () => Promise<void> = async () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new CustomerListScope()),
    );
  }

  override release(): void {
    if (this.typingTimer) clearTimeout(this.typingTimer);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new CustomerListKeys(this.app, intent);
    // on every call: the level above decides the concept (and the slot, used straight from the keys) (rule 1)
    this.concept = keys.concept;

    if (initialization) {
      this.searchNow = this.action(this.onSearch);
      this.scope.onSearch = this.searchNow;
      this.scope.onSyncSearch = (text) => this.onSyncSearch(text);
      this.scope.onStatus = this.action(this.onStatus);
      this.scope.onUnit = this.action(this.onUnit);
      this.scope.onQuery = this.action(this.onQuery);
      this.scope.onClearFilters = this.action(this.onClearFilters);
      this.scope.onRetry = this.action(this.onRetry);
      this.scope.onNew = this.action(this.onNew);
      this.scope.canCreate = WRITERS.includes(this.app.session?.user.profile ?? '');
    }

    const where: CustomersWhere = { search: keys.search, status: keys.status, unit: keys.unitFilter, page: keys.page, sort: keys.sort };
    this.show(where);
    keys.parentSlot(this.scope);

    // The same query as the list at hand: opening and closing the registration dialog passes through here, and
    // reloading would make the list flicker (rule 17).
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

  /** Reloads the current page and the counts (whoever changed the data notifies; cancelling does not notify). */
  async refresh(): Promise<void> {
    this.facetsFor = undefined;
    await this.reload(this.where());
  }

  // :: Actions

  protected onSyncSearch(text: string): void {
    // mirror of the typing: immediate, outside the journal (rule 18), no history
    untracked(() => (this.scope.searchText = text));
    if (this.typingTimer) clearTimeout(this.typingTimer);
    // the timer calls an action (rule 19): the search enters the queue like any outside request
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

  protected async onStatus(status: CustomerStatus | undefined): Promise<void> {
    if (status === this.scope.status) return;
    await this.moveTo({ ...this.where(), status, page: 1 });
  }

  protected async onUnit(unit: number | undefined): Promise<void> {
    if (unit === this.scope.unit) return;
    await this.moveTo({ ...this.where(), unit, page: 1 });
  }

  protected async onQuery(query: CustomerGridQuery): Promise<void> {
    const sort = query.sort.filter((term) => CUSTOMER_SORT_CODES.includes(term.field as CustomerSortCode)).slice(0, 4);
    const sameSort = JSON.stringify(sort) === JSON.stringify(this.scope.sort);
    // a new order goes back to the first page
    const page = sameSort ? Math.max(1, Math.trunc(query.page) || 1) : 1;
    await this.moveTo({ ...this.where(), sort, page });
  }

  protected async onClearFilters(): Promise<void> {
    untracked(() => (this.scope.searchText = ''));
    await this.moveTo({ ...this.where(), search: undefined, status: undefined, unit: undefined, page: 1 });
  }

  protected async onRetry(): Promise<void> {
    await this.reload(this.where());
  }

  protected async onNew(): Promise<void> {
    await new CustomerNewKeys(this.app).flip();
  }

  // :: State

  /** The list's state, as the concept keeps it. */
  private where(): CustomersWhere {
    return { search: this.scope.search, status: this.scope.status, unit: this.scope.unit, page: this.scope.page, sort: this.scope.sort };
  }

  private show(where: CustomersWhere): void {
    // what comes from the address (or the state) is part of the trip: in the journal (a failed flip gives it back)
    if (where.search !== this.scope.search || !this.scope.searchText) this.scope.searchText = where.search ?? '';
    this.scope.search = where.search;
    this.scope.status = where.status;
    this.scope.unit = where.unit;
    this.scope.page = where.page;
    if (JSON.stringify(where.sort) !== JSON.stringify(this.scope.sort)) this.scope.sort = where.sort;
  }

  /** Same place: state + handing back to the concept + `updateHistory` (rule 7), and the new page. */
  private async moveTo(where: CustomersWhere): Promise<void> {
    this.show(where);
    this.concept?.moveTo(where);
    this.updateHistory();
    await this.reload(where);
  }

  // :: Loading

  private query(where: CustomersWhere): Promise<Page<CustomerRow>> {
    return new CustomerQuery({
      search: where.search || undefined,
      situation: where.status,
      unit: where.unit,
      page: Math.max(0, where.page - 1),
      size: CUSTOMER_PAGE_SIZE,
      sort: customerSortToApi(where.sort as SortTerm[]),
    })
      .run(apiSession())
      .then((o) => o.page);
  }

  private begin(where: CustomersWhere): number {
    this.loadedFor = signatureOf(where);
    this.scope.loading = true;
    return ++this.pending;
  }

  /**
   * Requests the facets of the filters, unless those are in hand (or on the way): beside the page, through the queue,
   * the newest winning. A failure drops the counts (the filters show none), never the grid.
   */
  private reloadFacets(where: CustomersWhere): void {
    const signature = facetsSignatureOf(where);
    if (signature === this.facetsFor) return;
    this.facetsFor = signature;
    const token = ++this.facetsPending;
    const answer = new CustomerFacetsGet({ search: where.search || undefined, situation: where.status, unit: where.unit })
      .run(apiSession())
      .then((outcome) => outcome.facets);
    void this.deliver(
      answer,
      (facets) => this.applyFacets(token, facets),
      () => {
        if (token !== this.facetsPending) return;
        this.facetsFor = undefined;
        this.scope.facets = undefined;
      },
    );
  }

  private applyFacets(token: number, facets: CustomerFacets): void {
    if (token !== this.facetsPending) return; // lost the race: stays quiet
    this.scope.facets = facets;
    // the units the filter offers: those the last facets brought (kept when a later request fails)
    const units = facets.units.map((u) => ({ id: u.id, name: u.name }));
    if (JSON.stringify(units) !== JSON.stringify(this.scope.units)) this.scope.units = units;
  }

  /** Loading inside an action: writes directly (the action already has the turn, rule 19). */
  private async reload(where: CustomersWhere): Promise<void> {
    this.reloadFacets(where);
    const token = this.begin(where);
    try {
      this.apply(token, await this.query(where));
    } catch (caught) {
      this.fail(token, caught);
    }
  }

  private apply(token: number, page: Page<CustomerRow>): void {
    if (token !== this.pending) return; // lost the race: stays quiet
    this.scope.loading = false;
    this.scope.error = undefined;
    this.scope.total = page.total;
    // the API may correct the page (above the last): the list follows what came
    const served = page.page + 1;
    if (served !== this.scope.page && page.total > 0) {
      this.scope.page = served;
      this.loadedFor = signatureOf(this.where());
      this.concept?.moveTo(this.where());
      this.updateHistory();
    }
    this.rawRows = new Map(page.items.map((row) => [row.id, row]));
    this.scope.rows = reuseRows(
      this.scope.rows,
      page.items,
      (row) => row.id,
      (row, reuse) => this.rowOf(row, reuse),
    );
  }

  private fail(token: number, caught: unknown): void {
    if (token !== this.pending) return;
    this.loadedFor = undefined;
    this.scope.loading = false;
    this.scope.error = t('customers.list.loadFailed', { reason: caught instanceof Error ? caught.message : '' }).trim();
  }

  private rowOf(row: CustomerRow, reuse: CustomerRowScope | undefined): CustomerRowScope {
    const scope = reuse ?? new CustomerRowScope();
    const fields = customerRowFields(row);
    scope.identity = fields.id;
    // all the fields, always (rule 16)
    scope.name = fields.name;
    scope.cpfLabel = fields.cpfLabel;
    scope.phoneLabel = fields.phoneLabel;
    scope.email = fields.email;
    scope.unitName = fields.unitName;
    scope.petCount = fields.petCount;
    scope.situation = fields.situation;
    scope.situationLabel = fields.situationLabel;
    scope.balance = fields.balance;
    scope.balanceLabel = fields.balanceLabel;
    scope.sinceLabel = fields.sinceLabel;
    if (!reuse) {
      const id = fields.id;
      scope.onOpen = this.action(async () => {
        const keys = new CustomerDetailKeys(this.app); // from the state: the list comes back filtered
        keys.customer = id;
        keys.row = this.rawRows.get(id); // attribute: does not go to the address
        await keys.flip();
      });
      scope.update = this.update;
    }
    return scope;
  }
}
