/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter of `/store/pos/receipt` (Receipt): fetches the receipt of the sale in the address; closing goes back to the
 * POS with an empty cart (the paid sale has already left it).
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { SaleReceiptGet } from 'petshop-shared-api';
import { t } from '../../../../../i18n/i18n';
import { apiSession } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { apiFailureMessage } from '../../sales/sale-tasks';
import { PosKeys } from '../pos.key';
import { PosReceiptKeys } from './pos-receipt.key';
import { PosReceiptScope } from './pos-receipt.scope';

/** The sale receipt, in HTML. */
async function receiptOf(sale: number): Promise<string> {
  const { receipt } = await new SaleReceiptGet({ id: sale }).run(apiSession());
  return receipt.content.text();
}

/** Receipt dialog. */
export class PosReceiptPresenter extends CubePresenter<RootPresenter, PosReceiptScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private pending = 0;
  /** The receipt at hand (in the journal: a failed flip gives it back). */
  private readonly loadedSale = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new PosReceiptScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PosReceiptKeys(this.app, intent);
    // on every call: the level above decides the slot (rule 1)
    this.dialogSlot = keys.dialogSlot;
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onRetry = this.action(this.onRetry);
    }
    this.scope.receiptSale = keys.receiptSale;
    this.scope.title = keys.receiptSale ? t('pos.receipt.titleOf', { id: String(keys.receiptSale) }) : t('pos.receipt.title');
    this.dialogSlot(this.scope);
    if (keys.receiptSale === undefined) this.scope.error = t('pos.receipt.noSale');
    else if (keys.receiptSale !== this.loadedSale()) this.afterCommit(() => this.startLoad());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new PosReceiptKeys(this.app, intent);
    keys.receiptSale = this.scope.receiptSale;
  }

  /** Back to the POS, as it is (keys from the state). */
  protected async onClose(): Promise<void> {
    await new PosKeys(this.app).flip({ replace: true }); // the sale is over: Back from the POS does not reopen its receipt
  }

  protected async onRetry(): Promise<void> {
    const sale = this.scope.receiptSale;
    if (sale === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = '';
    try {
      const html = await receiptOf(sale);
      if (token === this.pending) this.show(sale, html);
    } catch (caught) {
      if (token === this.pending) this.fail(caught);
    }
  }

  private startLoad(): void {
    const sale = this.scope.receiptSale;
    if (sale === undefined) return;
    const token = ++this.pending;
    this.scope.loading = true;
    this.scope.error = '';
    void this.deliver(
      receiptOf(sale),
      (html) => {
        if (token === this.pending) this.show(sale, html);
      },
      (caught) => {
        if (token === this.pending) this.fail(caught);
      },
    );
  }

  private show(sale: number, html: string): void {
    this.scope.loading = false;
    this.scope.html = html;
    this.loadedSale(sale);
  }

  private fail(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.scope.error = message;
  }
}
