/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/pos` (POS). The cart is a draft sale on the server, created with the
 * first item; the address carries only its number (`pva`), and an F5 reopens the cart as it was.
 * Each change sends the whole list of items (the price comes from the catalog, on the server).
 *
 * Split: the API requests live in `pos-api.ts` and the calculations (items, search, lines) in
 * `pos-cart.ts`, which only return values; the search and the shortcuts belong to the `PosSearch` collaborator, which
 * receives the scope explicitly (see there). The actions and the cart remain here.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { SaleUpdate } from 'petshop-shared-api';
import { SIZES } from '../../../../domain/index';
import { CustomerPickerPresenter } from '../../../../components/index';
import { t } from '../../../../i18n/i18n';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { saleItemLineOf, type SaleItemLine } from '../sales/sale-lines';
import { apiFailureMessage } from '../sales/sale-tasks';
import type { SaleDetail, SaleItemInput } from '../sales/sales.types';
import { SALE_STATUS_LABELS } from '../sales/sales.vocab';
import { PosPaymentKeys } from './payment/pos-payment.key';
import { PosKeys } from './pos.key';
import { cancelSale, createDraft, fetchSale, sendChange } from './pos-api';
import { cartDiscount, cartQuantity, itemsEdited, itemsWithHit, itemsWithout, reuseLines } from './pos-cart';
import type { SearchHit } from './pos-lines';
import { PosSearch } from './pos-search';
import { PosScope } from './pos.scope';

/** POS screen. */
export class PosPresenter extends CubePresenter<RootPresenter, PosScope> {
  private shell?: RestrictedPresenter;
  private customerPicker?: CustomerPickerPresenter;
  /** Request tickets (they only count up, rule 18). */
  private pendingSale = 0;
  /** The sale whose cart is at hand (in the journal: a failed flip gives it back). */
  private readonly loadedSale = Scope.property(this.scope, 0);
  /** The search and the shortcuts (a collaborator that writes to the search part of the scope). */
  private readonly finder = new PosSearch(this, this.scope);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new PosScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PosKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await keys.owner?.allowEntry('pos', intent))) return false;
    if (initialization) {
      this.scope.onSyncSearch = (text) => untracked(() => (this.scope.search = text));
      this.scope.onSearch = this.action(this.onSearch);
      this.scope.onAddHit = this.action(this.onAddHit);
      this.scope.onAddFirst = this.action(this.onAddFirst);
      this.scope.onAddShortcut = this.action(this.onAddShortcut);
      this.scope.onSelectSize = this.action(this.onSelectSize);
      this.scope.onEditLine = this.action(this.onEditLine);
      this.scope.onRemoveLine = this.action(this.onRemoveLine);
      this.scope.onClearCustomer = this.action(this.onClearCustomer);
      this.scope.onDiscard = this.action(this.onDiscard);
      this.scope.onCheckout = this.action(this.onCheckout);
      this.scope.onRetry = this.action(this.onRetry);
      // component in the minimal shape: the customer is this screen's state; the scope goes only once
      this.customerPicker = new CustomerPickerPresenter(this, {
        onChange: (id) => this.onPickCustomer(id),
        onClear: () => this.onClearCustomer(),
      });
      this.scope.customerPicker = this.customerPicker.scope;
      this.afterCommit(() => this.finder.loadServices());
    }
    keys.posScreen = this;
    keys.parentSlot(this.scope);

    this.scope.sale = keys.sale;
    if (keys.sale === undefined) {
      // no sale in the address: empty cart (nothing on the server yet)
      if (this.loadedSale() !== 0) this.showEmpty();
    }
    if (keys.sale !== undefined && keys.sale !== this.loadedSale()) {
      this.afterCommit(() => this.startLoad());
    } else if (this.scope.loading) {
      // Back in the middle of loading another cart: its response does not count for this address
      this.afterCommit(() => this.dropLoad());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new PosKeys(this.app, intent);
    keys.sale = this.scope.sale;
  }

  /** The payment notifies that the sale was paid: the POS goes back to an empty cart. */
  paid(saleId: number): void {
    if (this.scope.sale !== saleId && this.scope.sale !== undefined) return;
    // F5 on the payment: the load of this sale's cart, in flight or already arrived, would warn "already paid"
    ++this.pendingSale;
    this.scope.loading = false;
    this.scope.sale = undefined;
    this.showEmpty();
  }

  // :: Search

  protected async onSearch(text: string): Promise<void> {
    this.finder.search(text);
  }

  protected async onAddHit(key: string): Promise<void> {
    const hit = this.scope.results.find((candidate) => candidate.key === key);
    if (hit) await this.add(hit);
  }

  /**
   * Enter in the search. The barcode reader types and hits Enter before the pause that triggers the
   * search: without checking, the first item of the PREVIOUS search went into the cart. If the result is not
   * for the typed text, searches now (inside the action, which already has the turn) and then adds the first one.
   */
  protected async onAddFirst(): Promise<void> {
    if (!(await this.finder.ensureFor(this.scope.search.trim()))) return;
    const hit = this.scope.results.find((candidate) => candidate.available);
    if (hit) await this.add(hit);
  }

  protected async onAddShortcut(serviceId: number): Promise<void> {
    const hit = this.finder.serviceHit(serviceId);
    if (hit) await this.add(hit);
  }

  protected async onSelectSize(index: number): Promise<void> {
    const size = SIZES[index];
    if (!size || size === this.scope.size) return;
    this.scope.size = size;
    this.finder.resize(size);
  }

  // :: Cart

  protected async onEditLine(key: string, quantity: number, discountAmount: number): Promise<void> {
    const line = this.scope.lines.find((candidate) => candidate.key === key);
    if (!line) return;
    const qty = cartQuantity(quantity);
    const discount = cartDiscount(discountAmount);
    if (discount > line.price * qty) {
      this.scope.notice = t('pos.discountTooBig', { name: line.name });
      // gives the grid back what counts: only the edited line is replaced (the view redraws it with the accepted value)
      this.scope.lines = this.scope.lines.map((candidate) => (candidate === line ? { ...line } : candidate));
      return;
    }
    await this.save(itemsEdited(this.scope.lines, key, qty, discount));
  }

  protected async onRemoveLine(key: string): Promise<void> {
    await this.save(itemsWithout(this.scope.lines, key));
  }

  protected async onPickCustomer(customerId: number): Promise<void> {
    if (customerId === this.scope.customerId) return;
    this.customerPicker?.show(customerId);
    this.scope.customerId = customerId;
    const sale = this.scope.sale;
    if (sale === undefined) {
      // goes with the draft, on the first item; until then, the header shows the text of the choice (without it,
      // it said "Sem cliente identificado" with the customer chosen in the combo)
      this.scope.customerName = this.customerPicker?.scope.selectedLabel ?? '';
      return;
    }
    await this.change(() => sendChange(new SaleUpdate({ id: sale, fields: { customerId } })));
  }

  protected async onClearCustomer(): Promise<void> {
    this.customerPicker?.show(undefined);
    this.scope.customerId = undefined;
    this.scope.customerName = '';
    const sale = this.scope.sale;
    if (sale !== undefined) await this.change(() => sendChange(new SaleUpdate({ id: sale, fields: { customerId: null } })));
  }

  protected async onDiscard(): Promise<void> {
    const sale = this.scope.sale;
    if (sale !== undefined) {
      this.scope.busy = true;
      try {
        await cancelSale(sale);
      } catch (caught) {
        const message = apiFailureMessage(caught);
        if (message === undefined) throw caught;
        this.scope.notice = t('pos.discardFailed', { message });
        return;
      } finally {
        this.scope.busy = false;
      }
    }
    this.scope.sale = undefined;
    this.showEmpty();
    this.updateHistory(); // same place: state + updateHistory (rule 7)
  }

  protected async onCheckout(): Promise<void> {
    if (!this.scope.canCheckout) return;
    await new PosPaymentKeys(this.app).flip();
  }

  protected async onRetry(): Promise<void> {
    const sale = this.scope.sale;
    if (sale === undefined) return;
    const token = ++this.pendingSale;
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      const detail = await fetchSale(sale);
      if (token === this.pendingSale) this.showLoaded(detail);
    } catch (caught) {
      if (token === this.pendingSale) this.failLoad(caught);
    }
  }

  // :: Parts

  /** The shell's unit. */
  unitId(): number {
    return this.shell?.unitId ?? 0;
  }

  /** Adds an item: a product already in the cart adds 1; a service too, if at the same price. */
  private async add(hit: SearchHit): Promise<void> {
    if (!hit.available) {
      this.scope.notice = t('pos.outOfStock', { name: hit.name });
      return;
    }
    await this.save(itemsWithHit(this.scope.lines, hit, this.scope.size));
  }

  /** Saves the item list; with no draft yet, creates it (and the number enters the address). */
  private async save(items: SaleItemInput[]): Promise<void> {
    await this.change(async () => {
      let sale = this.scope.sale;
      if (sale === undefined) {
        sale = await createDraft(this.unitId(), this.scope.customerId);
        this.scope.sale = sale;
        this.loadedSale(sale);
        this.updateHistory(); // the cart now has an identity: F5 goes back to it
      }
      return sendChange(new SaleUpdate({ id: sale, fields: { items } }));
    });
  }

  /** A change to the draft: shows what the server returned, or the failure notice. */
  private async change(request: () => Promise<SaleDetail>): Promise<void> {
    this.scope.busy = true;
    this.scope.notice = '';
    try {
      this.showLoaded(await request());
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.notice = message;
    } finally {
      this.scope.busy = false;
    }
  }

  private startLoad(): void {
    const sale = this.scope.sale;
    if (sale === undefined) return;
    const token = ++this.pendingSale;
    this.scope.loading = true;
    this.scope.error = undefined;
    void this.deliver(
      fetchSale(sale),
      (detail) => {
        if (token === this.pendingSale) this.showLoaded(detail);
      },
      (caught) => {
        if (token === this.pendingSale) this.failLoad(caught);
      },
    );
  }

  private showLoaded(detail: SaleDetail): void {
    this.scope.loading = false;
    if (detail.status !== 'draft') {
      // old link or another tab: the sale has already left the POS; the address loses the number
      this.scope.notice = t('pos.alreadyClosed', { id: String(detail.id), status: SALE_STATUS_LABELS[detail.status].toLowerCase() });
      this.scope.sale = undefined;
      this.showEmpty(true);
      return;
    }
    this.scope.lines = reuseLines(this.scope.lines, detail.items.map(saleItemLineOf));
    this.scope.total = detail.total;
    this.scope.customerId = detail.customerId ?? undefined;
    this.scope.customerName = detail.customerName;
    // the combo's text: the choice's, if it is the same customer; otherwise (F5), the name that came (without it, the
    // combo stayed empty with the customer in the sale)
    const picker = this.customerPicker?.scope;
    const id = detail.customerId ?? undefined;
    const sameChoice = picker !== undefined && picker.selectedId === id && picker.selectedLabel !== '';
    this.customerPicker?.show(id, sameChoice ? undefined : detail.customerName);
    this.loadedSale(detail.id);
  }

  /** Discards the cart load in flight (it was for another address). */
  private dropLoad(): void {
    ++this.pendingSale;
    this.scope.loading = false;
  }

  private failLoad(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.scope.error = message;
  }

  /** Empty cart, no customer; the notice stays if requested. */
  private showEmpty(keepNotice = false): void {
    this.scope.lines = [] as SaleItemLine[];
    this.scope.total = 0;
    this.scope.customerId = undefined;
    this.scope.customerName = '';
    this.scope.error = undefined;
    if (!keepNotice) this.scope.notice = '';
    this.customerPicker?.show(undefined);
    this.loadedSale(0);
  }
}
