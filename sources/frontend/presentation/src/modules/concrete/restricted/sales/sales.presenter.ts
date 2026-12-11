/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/sales` (Sales): server list with filters, order and page in the address,
 * detail in a dialog and CSV export (content built here; saving belongs to the platform, rule 14).
 *
 * Split: the API requests live in `sales-api.ts` and the calculations (query, signature, order,
 * page, sellers) in `sales-query.ts`; both only return values. Whoever changes the scope is this
 * presenter.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { PeriodPickerPresenter } from '../../../../components/period-picker/period-picker.presenter';
import { PAYMENT_METHODS, readChoice } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { Clock, FileSaver } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { SaleDetailKeys } from './detail/sale-detail.key';
import { apiFailureMessage } from './sale-tasks';
import { SalesKeys } from './sales.key';
import { exportSales, fetchSalesPage, fetchSellers } from './sales-api';
import { clampSalesPage, normalizeSalesSort, salesQueryOf, salesSignature, sellerOptionsOf } from './sales-query';
import { saleLineOf, salesCsv } from './sales-table';
import { SalesScope, type SalesGridRequest } from './sales.scope';
import type { SalesPage, SalesQuery, Seller } from './sales.types';
import type { SalePeriod } from './sales.vocab';

/** Sales screen. */
export class SalesPresenter extends CubePresenter<RootPresenter, SalesScope> {
  private shell?: RestrictedPresenter;
  /** Request ticket: only counts up and never comes back (rule 18). */
  private pending = 0;
  /** The query of the list at hand (in the journal: a failed flip gives it back). */
  private readonly loadedFor = Scope.property(this.scope, '');
  /** Users (loaded once); the sellers come from them per unit. */
  private users: Seller[] | undefined;
  private picker!: PeriodPickerPresenter;
  /** The unit of the sellers on show (in the journal: the unit switch redoes them). */
  private readonly sellersUnit = Scope.property(this.scope, 0);
  /** Today: the periods count from it (in the journal). */
  private readonly day = Scope.property(this.scope, '');
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SalesScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SalesKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('sales', intent))) return false;
    if (initialization) {
      // component in the minimal shape: the period is this screen's state; the scope goes only once
      this.picker = new PeriodPickerPresenter(this, (period) => this.onPeriod(period));
      this.picker.scope.caption = t('sales.period');
      this.scope.periodPicker = this.picker.scope;
      this.scope.onSelectSeller = this.action(this.onSelectSeller);
      this.scope.onSelectMethod = this.action(this.onSelectMethod);
      this.scope.onGridRequest = this.action(this.onGridRequest);
      this.scope.onSelectPage = this.action(this.onSelectPage);
      this.scope.onOpenSale = this.action(this.onOpenSale);
      this.scope.onExportCsv = this.action(this.onExportCsv);
      this.scope.onRetry = this.action(this.onRetry);
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }
    keys.salesScreen = this;
    this.day(Clock.INSTANCE.today()); // reread on every pass: after midnight, the next trip reloads
    keys.parentSlot(this.scope);

    this.scope.period = keys.period;
    this.picker.show(keys.period);
    this.scope.seller = keys.seller;
    this.scope.method = keys.method;
    this.scope.page = keys.page;
    this.scope.sort = keys.sort;
    // the shell switched the unit: the sellers are different, and a filter on one from the old unit leaves
    // (before comparing the query, which changes with it)
    if (this.users && this.sellersUnit() !== this.unitId()) this.showSellers();
    // the same query (coming back from the detail): nothing to fetch (rule 17)
    if (this.loadedFor() !== this.signature()) this.afterCommit(() => this.startLoad());
    else if (this.scope.loading) this.afterCommit(() => this.dropLoad()); // Back in the middle of another load
    if (!this.users) this.afterCommit(() => this.startSellers());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SalesKeys(this.app, intent);
    keys.period = this.scope.period;
    keys.seller = this.scope.seller;
    keys.method = this.scope.method;
    keys.page = this.scope.page;
    keys.sort = this.scope.sort;
  }

  override release(): void {
    this.stopWatchingDay();
    super.release();
  }

  /** Whoever changed a sale (the detail, when cancelling) notifies: the page is fetched again. */
  async refresh(): Promise<void> {
    await this.reload();
  }

  // :: Actions

  protected async onPeriod(period: SalePeriod): Promise<void> {
    if (period === this.scope.period) return;
    this.scope.period = period;
    this.picker.show(period);
    await this.restart();
  }

  /** The day turned over with the list open: the periods ("hoje", "últimos 7 dias"...) belong to another day. */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== SalesKeys.place) return; // the detail on top: coming back rereads the clock
    this.day(today);
    if (this.loadedFor() !== this.signature()) await this.reload();
  }

  protected async onSelectSeller(index: number): Promise<void> {
    const seller = index > 0 ? this.scope.sellers[index - 1]?.id : undefined;
    if (seller === this.scope.seller) return;
    this.scope.seller = seller;
    await this.restart();
  }

  protected async onSelectMethod(index: number): Promise<void> {
    const method = index > 0 ? readChoice(PAYMENT_METHODS[index - 1], PAYMENT_METHODS) : undefined;
    if (method === this.scope.method) return;
    this.scope.method = method;
    await this.restart();
  }

  protected async onGridRequest(request: SalesGridRequest): Promise<void> {
    const sort = normalizeSalesSort(request.sort);
    const sortChanged = JSON.stringify(sort) !== JSON.stringify(this.scope.sort);
    const page = sortChanged ? 1 : clampSalesPage(request.page, this.scope.pageCount);
    if (!sortChanged && page === this.scope.page) return;
    this.scope.sort = sort;
    this.scope.page = page;
    await this.reload();
    this.updateHistory();
  }

  protected async onSelectPage(page: number): Promise<void> {
    const wanted = clampSalesPage(page, this.scope.pageCount);
    if (wanted === this.scope.page) return;
    this.scope.page = wanted;
    await this.reload();
    this.updateHistory();
  }

  protected async onOpenSale(id: number): Promise<void> {
    const keys = new SaleDetailKeys(this.app);
    keys.sale = id;
    await keys.flip();
  }

  /** Builds the CSV of all sales of the query and hands it to the save service. */
  protected async onExportCsv(): Promise<void> {
    this.scope.exporting = true;
    this.scope.exportNote = '';
    try {
      const query = this.query();
      const result = await exportSales(query);
      const csv = salesCsv(result.items);
      FileSaver.INSTANCE.save(t('sales.csvFile', { period: query.period }), new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      this.scope.exportNote =
        result.total > result.items.length
          ? t('sales.exportPartial', { count: I18n.INSTANCE.number(result.items.length), total: I18n.INSTANCE.number(result.total) })
          : t('sales.exportDone', { count: I18n.INSTANCE.number(result.items.length) });
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.exportNote = t('sales.exportFailed', { message });
    } finally {
      this.scope.exporting = false;
    }
  }

  protected async onRetry(): Promise<void> {
    await this.reload();
  }

  // :: Loading

  /** New filter: back to the first page, fetches and updates the address (same place, rule 7). */
  private async restart(): Promise<void> {
    this.scope.page = 1;
    await this.reload();
    this.updateHistory();
  }

  private unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  private query(): SalesQuery {
    return salesQueryOf(this.unitId(), this.scope);
  }

  /** A page of the list. */
  private fetchPage(): Promise<SalesPage> {
    return fetchSalesPage(this.query());
  }

  /** What identifies the list at hand (unit and query). */
  private signature(): string {
    return salesSignature(this.unitId(), this.scope, this.day());
  }

  /** Load after the flip: the response comes in on its turn (rule 19). */
  private startLoad(): void {
    const token = ++this.pending;
    const signature = this.signature();
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      this.fetchPage(),
      (page) => this.show(page, token, signature),
      (caught) => this.fail(caught, token),
    );
  }

  /** Load inside an action: the action already has the turn. */
  private async reload(): Promise<void> {
    const token = ++this.pending;
    const signature = this.signature();
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      this.show(await this.fetchPage(), token, signature);
    } catch (caught) {
      this.fail(caught, token);
    }
  }

  private show(page: SalesPage, token: number, signature: string): void {
    if (token !== this.pending) return; // lost the race: stays quiet (rule 6)
    this.scope.rows = page.items.map(saleLineOf);
    this.scope.total = page.total;
    this.scope.sum = page.sum;
    this.scope.loading = false;
    // the requested page was past the last: the API returned the last, and the address follows
    const shown = page.page + 1;
    if (shown !== this.scope.page) {
      this.scope.page = shown;
      this.loadedFor(this.signature());
      this.updateHistory();
    } else {
      this.loadedFor(signature);
    }
  }

  private fail(caught: unknown, token: number): void {
    if (token !== this.pending) return;
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.loadedFor('');
    this.scope.error = message;
  }

  /** Sellers: once, after the flip. */
  private startSellers(): void {
    void this.deliver(
      fetchSellers(),
      (users) => {
        this.users = users;
        // the seller from the address is not from the unit (old or edited link): the combo would show "Todos"
        // with the list filtered by them; the filter leaves, and the list and the address follow
        if (this.showSellers()) {
          this.startLoad();
          this.updateHistory();
        }
      },
      (caught) => {
        // without the list, the filter shows only "Todos"; the failure does not block the screen
        if (apiFailureMessage(caught) === undefined) throw caught;
      },
    );
  }

  /** The unit's sellers; returns `true` if the filter's seller is not among them and left. */
  private showSellers(): boolean {
    const unitId = this.unitId();
    this.sellersUnit(unitId);
    const sellers = sellerOptionsOf(this.users ?? [], unitId, (a, b) => I18n.INSTANCE.compare(a, b));
    this.scope.sellers = sellers;
    const seller = this.scope.seller;
    if (seller === undefined || sellers.some((option) => option.id === seller)) return false;
    this.scope.seller = undefined;
    this.scope.page = 1;
    return true;
  }

  /** Discards the load in flight (it was for another address). */
  private dropLoad(): void {
    ++this.pending;
    this.scope.loading = false;
  }
}
