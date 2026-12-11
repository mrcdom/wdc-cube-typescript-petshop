/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/store/pos/receipt` (Recibo): busca o recibo da venda do endereço; fechar volta ao
 * PDV com o carrinho vazio (a venda paga já saiu dele).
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

/** O recibo da venda, em HTML. */
async function receiptOf(sale: number): Promise<string> {
  const { receipt } = await new SaleReceiptGet().id(sale).run(apiSession());
  return receipt.content.text();
}

/** Diálogo do recibo. */
export class PosReceiptPresenter extends CubePresenter<RootPresenter, PosReceiptScope> {
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private pending = 0;
  /** O recibo em mãos (no diário: um flip que falha o devolve). */
  private readonly loadedSale = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new PosReceiptScope()),
    );
  }

  override release(): void {
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new PosReceiptKeys(this.app, intent);
    // em toda chamada: quem decide o slot é o nível de cima (regra 1)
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

  /** Volta ao PDV, como ele está (keys a partir do estado). */
  protected async onClose(): Promise<void> {
    await new PosKeys(this.app).flip();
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
