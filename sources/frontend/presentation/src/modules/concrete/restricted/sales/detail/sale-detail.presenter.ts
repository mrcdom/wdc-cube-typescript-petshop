/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/sales/detail` (Sale): shows the sale from the address, the receipt and cancels (the
 * manager refunds a paid sale). Whoever changes the sale notifies the list (`refresh`); closing does not notify.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { SaleGet, SaleReceiptGet, SaleUpdate } from 'petshop-shared-api';
import { formatDateTime, formatMoney } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { t } from '../../../../../i18n/i18n';
import type { RootPresenter } from '../../../../root.presenter';
import { paymentLabelOf, saleItemLineOf } from '../sale-lines';
import { apiFailureMessage } from '../sale-tasks';
import { SalesKeys } from '../sales.key';
import type { SalesPresenter } from '../sales.presenter';
import type { SaleDetail } from '../sales.types';
import { SALE_STATUS_LABELS } from '../sales.vocab';
import { SaleDetailKeys } from './sale-detail.key';
import { SaleDetailScope } from './sale-detail.scope';

/** Sale dialog. */
export class SaleDetailPresenter extends CubePresenter<RootPresenter, SaleDetailScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private salesScreen?: SalesPresenter;
  private pending = 0;
  /** The sale at hand (in the journal: a failed flip gives it back). */
  private readonly loadedId = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new SaleDetailScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SaleDetailKeys(this.app, intent);
    // on every call: the level above decides the slot and who the list is (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.salesScreen = keys.salesScreen;
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onCancelSale = this.action(this.onCancelSale);
      this.scope.onShowReceipt = this.action(this.onShowReceipt);
      this.scope.onHideReceipt = this.action(this.onHideReceipt);
      this.scope.onRetry = this.action(this.onRetry);
    }
    this.scope.sale = keys.sale;
    this.scope.title = keys.sale ? t('sales.detail.titleOf', { id: String(keys.sale) }) : t('sales.detail.title');
    this.dialogSlot(this.scope);
    if (keys.sale === undefined) {
      this.scope.error = t('sales.detail.noSale');
    } else if (keys.sale !== this.loadedId()) {
      this.afterCommit(() => this.startLoad());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new SaleDetailKeys(this.app, intent);
    keys.sale = this.scope.sale;
  }

  /** Back to the list, as it is (keys from the state). */
  protected async onClose(): Promise<void> {
    await new SalesKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  protected async onCancelSale(): Promise<void> {
    const id = this.scope.sale;
    if (id === undefined || !this.scope.canCancel) return;
    this.scope.cancelling = true;
    this.scope.error = undefined;
    try {
      this.show((await new SaleUpdate({ id, fields: { status: 'cancelled' } }).run(apiSession())).sale);
      this.scope.receiptHtml = undefined;
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.error = message;
      return;
    } finally {
      this.scope.cancelling = false;
    }
    // whoever changed the sale notifies the list (rule 17)
    this.salesScreen?.refresh();
  }

  protected async onShowReceipt(): Promise<void> {
    const id = this.scope.sale;
    if (id === undefined) return;
    this.scope.loadingReceipt = true;
    try {
      const { receipt } = await new SaleReceiptGet({ id }).run(apiSession());
      this.scope.receiptHtml = await receipt.content.text();
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.error = message;
    } finally {
      this.scope.loadingReceipt = false;
    }
  }

  protected async onHideReceipt(): Promise<void> {
    this.scope.receiptHtml = undefined;
  }

  protected async onRetry(): Promise<void> {
    const id = this.scope.sale;
    if (id === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = undefined;
    try {
      const { sale } = await new SaleGet({ id }).run(apiSession());
      if (token === this.pending) this.show(sale);
    } catch (caught) {
      if (token === this.pending) this.fail(caught);
    }
  }

  private startLoad(): void {
    const id = this.scope.sale;
    if (id === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = undefined;
    this.scope.receiptHtml = undefined;
    void this.deliver(
      new SaleGet({ id }).run(apiSession()).then(({ sale }) => sale),
      (sale) => {
        if (token === this.pending) this.show(sale);
      },
      (caught) => {
        if (token === this.pending) this.fail(caught);
      },
    );
  }

  private show(sale: SaleDetail): void {
    const scope = this.scope;
    scope.loading = false;
    scope.atLabel = formatDateTime(sale.at);
    scope.unitName = sale.unitName;
    scope.sellerName = sale.sellerName;
    scope.customerName = sale.customerName;
    scope.status = sale.status;
    scope.statusLabel = SALE_STATUS_LABELS[sale.status];
    scope.totalLabel = formatMoney(sale.total);
    scope.items = sale.items.map(saleItemLineOf);
    scope.payments = sale.payments.map(paymentLabelOf);
    scope.canCancel = sale.status === 'paid' && this.app.session?.user.profile === 'manager';
    this.loadedId(sale.id);
  }

  private fail(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.scope.error = message;
  }
}
