/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/sales` (Sales): server list with filters, order and page in the address,
 * detail in a dialog and CSV export (content built here; saving belongs to the platform, rule 14).
 *
 * Split: the API requests live in `sales-api.ts`, the calculations (query, signature, order,
 * page, sellers) in `sales-query.ts` and the export's file in `sales-export.ts`; they only return values. Whoever
 * changes the scope is this presenter.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { PeriodPickerPresenter } from '../../../../components/period-picker/period-picker.presenter';
import { PAYMENT_METHODS, readChoice } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { Clock } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { SaleDetailKeys } from './detail/sale-detail.key';
import { apiFailureMessage } from './sale-tasks';
import { SalesKeys } from './sales.key';
import { fetchSalesPage, fetchSellers } from './sales-api';
import { exportSalesCsv } from './sales-export';
import { clampSalesPage, salesGridChange, salesQueryOf, salesSignature, sellerOptionsOf } from './sales-query';
import { saleLineOf } from './sales-table';
import { SalesScope, type SalesGridRequest } from './sales.scope';
import type { SalesPage, SalesQuery, Seller } from './sales.types';
import type { SalePeriod } from './sales.vocab';

/** The key of the page's load: the last one asked for wins. */
const PAGE_LOAD = 'page';

/** Sales screen. */
export class SalesPresenter extends CubePresenter<RootPresenter, SalesScope> {
  private shell?: RestrictedPresenter;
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
    if (this.loadedFor() !== this.signature()) this.afterCommit(() => this.load());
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
  refresh(): void {
    this.load();
  }

  // :: Actions

  protected async onPeriod(period: SalePeriod): Promise<void> {
    if (period === this.scope.period) return;
    this.scope.period = period;
    this.picker.show(period);
    this.restart();
  }

  /** The day turned over with the list open: the periods ("hoje", "últimos 7 dias"...) belong to another day. */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== SalesKeys.place) return; // the detail on top: coming back rereads the clock
    this.day(today);
    if (this.loadedFor() !== this.signature()) this.load();
  }

  protected async onSelectSeller(index: number): Promise<void> {
    const seller = index > 0 ? this.scope.sellers[index - 1]?.id : undefined;
    if (seller === this.scope.seller) return;
    this.scope.seller = seller;
    this.restart();
  }

  protected async onSelectMethod(index: number): Promise<void> {
    const method = index > 0 ? readChoice(PAYMENT_METHODS[index - 1], PAYMENT_METHODS) : undefined;
    if (method === this.scope.method) return;
    this.scope.method = method;
    this.restart();
  }

  protected async onGridRequest(request: SalesGridRequest): Promise<void> {
    const change = salesGridChange(request, this.scope);
    if (!change) return;
    this.scope.sort = change.sort;
    this.scope.page = change.page;
    this.load();
    this.updateHistory();
  }

  protected async onSelectPage(page: number): Promise<void> {
    const wanted = clampSalesPage(page, this.scope.pageCount);
    if (wanted === this.scope.page) return;
    this.scope.page = wanted;
    this.load();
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
      this.scope.exportNote = await exportSalesCsv(this.query());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.exportNote = t('sales.exportFailed', { message });
    } finally {
      this.scope.exporting = false;
    }
  }

  protected async onRetry(): Promise<void> {
    this.load();
  }

  // :: Loading

  /** New filter: back to the first page, fetches and updates the address (same place, rule 7). */
  private restart(): void {
    this.scope.page = 1;
    this.load();
    this.updateHistory();
  }

  private unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  private query(): SalesQuery {
    return salesQueryOf(this.unitId(), this.scope);
  }

  /** What identifies the list at hand (unit and query). */
  private signature(): string {
    return salesSignature(this.unitId(), this.scope, this.day());
  }

  /**
   * Fetches the page of the query on screen, an action whose answer comes in a keyed deliver (rule 19): the loading
   * state is written in its turn, the filters, the order and the pages stay clickable while the request is on its way,
   * and the last load asked for wins (an answer for a previous query, or its failure, never writes over the current
   * one). From the flip (`afterCommit`), from an action or from the detail (`refresh`): the same load.
   */
  private readonly load = this.action((): void => {
    const signature = this.signature();
    const query = this.query();
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      PAGE_LOAD,
      () => fetchSalesPage(query),
      (page) => this.show(page, signature),
      (caught) => this.fail(caught),
    );
  }, 'load');

  private show(page: SalesPage, signature: string): void {
    this.scope.rows = page.items.map(saleLineOf);
    this.scope.total = page.total;
    this.scope.sum = page.sum;
    this.scope.loading = false;
    // the requested page was past the last: the API returned the last, and the address is corrected in place
    const shown = page.page + 1;
    if (shown !== this.scope.page) {
      this.scope.page = shown;
      this.loadedFor(this.signature());
      this.updateHistory({ replace: true });
    } else {
      this.loadedFor(signature);
    }
  }

  private fail(caught: unknown): void {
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
        // with the list filtered by them; the filter leaves, and the list and the address (corrected in place) follow
        if (this.showSellers()) {
          this.load();
          this.updateHistory({ replace: true });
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

  /**
   * Discards the load in flight (it was for another address): a newer deliver under the key, with nothing to fetch,
   * drops its answer and its failure. The loading state is written in this action's turn.
   */
  private readonly dropLoad = this.action((): void => {
    this.scope.loading = false;
    void this.deliver(PAGE_LOAD, Promise.resolve(), () => undefined);
  }, 'dropLoad');
}
