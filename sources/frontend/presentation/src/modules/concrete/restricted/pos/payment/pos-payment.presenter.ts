/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/pos/payment` (Payment). The method goes in the address; the authorization is slow
 * (a server task, followed with progress) and, approved, leads to the receipt. An F5 in the middle, with the
 * sale already paid, also leads to the receipt; a declined card stays in the dialog, with the cart intact.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { PaymentAuthorize, SaleGet } from 'petshop-shared-api';
import { PAYMENT_METHODS } from '../../../../../domain/index';
import { apiSession } from '../../../../../infra/index';
import { t } from '../../../../../i18n/i18n';
import type { RootPresenter } from '../../../../root.presenter';
import { apiFailureMessage, waitTask } from '../../sales/sale-tasks';
import type { SaleDetail } from '../../sales/sales.types';
import { SALE_STATUS_LABELS } from '../../sales/sales.vocab';
import { PosKeys } from '../pos.key';
import type { PosPresenter } from '../pos.presenter';
import { PosReceiptKeys } from '../receipt/pos-receipt.key';
import { PosPaymentKeys } from './pos-payment.key';
import { PosPaymentScope } from './pos-payment.scope';

/** Payment dialog. */
export class PosPaymentPresenter extends CubePresenter<RootPresenter, PosPaymentScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private posScreen?: PosPresenter;
  private pending = 0;
  /** The sale at hand (in the journal: a failed flip gives it back). */
  private readonly loadedSale = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new PosPaymentScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PosPaymentKeys(this.app, intent);
    // on every call: the slot and the POS screen come from the level above (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.posScreen = keys.posScreen;
    if (initialization) {
      this.scope.onSelectMethod = this.action(this.onSelectMethod);
      this.scope.onSelectInstallments = this.action(this.onSelectInstallments);
      this.scope.onSyncReceived = (text) => untracked(() => (this.scope.receivedText = text));
      this.scope.onConfirm = this.action(this.onConfirm);
      this.scope.onClose = this.action(this.onClose);
    }
    this.scope.sale = keys.sale;
    this.scope.method = keys.method;
    this.dialogSlot(this.scope);
    if (keys.sale === undefined) {
      this.scope.error = t('pos.payment.noSale');
    } else if (keys.sale !== this.loadedSale()) {
      this.afterCommit(() => this.startLoad());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new PosPaymentKeys(this.app, intent);
    keys.method = this.scope.method;
  }

  protected async onSelectMethod(index: number): Promise<void> {
    const method = PAYMENT_METHODS[index];
    if (!method || method === this.scope.method || this.scope.authorizing) return;
    this.scope.method = method;
    this.scope.installments = 1;
    this.scope.error = '';
    this.updateHistory(); // same place: state + updateHistory (rule 7)
  }

  protected async onSelectInstallments(index: number): Promise<void> {
    this.scope.installments = Math.min(Math.max(1, Math.trunc(index) + 1), this.scope.maxInstallments);
  }

  /** Requests the payment and follows the authorization; approved, goes to the receipt. */
  protected async onConfirm(): Promise<void> {
    const sale = this.scope.sale;
    const method = this.scope.method;
    if (sale === undefined || !method || !this.scope.canConfirm) return;
    this.scope.error = '';
    this.scope.progress = 0;
    this.scope.authorizing = true;
    let failure: string | undefined;
    try {
      const installments = method === 'credit' ? this.scope.installments : 1;
      const { taskId } = await new PaymentAuthorize({ id: sale, fields: { payments: [{ method, amount: this.scope.total, installments }] } }).run(apiSession());
      // the action holds the turn while authorizing; the progress goes to its scope (rule 19)
      const status = await waitTask(taskId, (progress) => (this.scope.progress = progress));
      failure = status.error;
    } catch (caught) {
      failure = apiFailureMessage(caught);
      if (failure === undefined) {
        this.scope.authorizing = false;
        throw caught;
      }
    }
    if (failure !== undefined) {
      this.scope.authorizing = false;
      this.scope.error = failure;
      return;
    }
    await this.showReceipt(sale);
  }

  /** Back to the cart, as it is (keys from the state). */
  protected async onClose(): Promise<void> {
    if (this.scope.authorizing) return;
    await new PosKeys(this.app).flip({ replace: true }); // closing: in place of the dialog, as Back would
  }

  /** The sale was paid: the POS empties the cart and the receipt opens. */
  private async showReceipt(sale: number): Promise<void> {
    this.posScreen?.paid(sale);
    const keys = new PosReceiptKeys(this.app);
    keys.receiptSale = sale;
    await keys.flip({ replace: true }); // in place of the payment: a paid sale is not paid again by Back
  }

  private startLoad(): void {
    const sale = this.scope.sale;
    if (sale === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = '';
    void this.deliver(
      new SaleGet({ id: sale }).run(apiSession()).then(({ sale: detail }) => detail),
      async (detail) => {
        if (token === this.pending) await this.show(detail);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        const message = apiFailureMessage(caught);
        if (message === undefined) throw caught;
        this.scope.error = message;
      },
    );
  }

  private async show(detail: SaleDetail): Promise<void> {
    this.scope.loading = false;
    this.loadedSale(detail.id);
    if (detail.status === 'paid') {
      // F5 in the middle of the authorization (or an old link): the payment already went through; shows the receipt
      await this.showReceipt(detail.id);
      return;
    }
    if (detail.status !== 'draft') {
      this.scope.error = t('pos.payment.notReceivable', { id: String(detail.id), status: SALE_STATUS_LABELS[detail.status].toLowerCase() });
      return;
    }
    this.scope.total = detail.total;
    this.scope.itemCount = detail.items.reduce((sum, item) => sum + item.quantity, 0);
    this.scope.customerName = detail.customerName;
  }
}
