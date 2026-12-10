/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/vendas/detalhe` (Venda): mostra a venda do endereço, o recibo e cancela (o
 * gerente estorna uma venda paga). Quem muda a venda avisa a lista (`refresh`); fechar não avisa.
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

/** Diálogo da venda. */
export class SaleDetailPresenter extends CubePresenter<RootPresenter, SaleDetailScope> {
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private salesScreen?: SalesPresenter;
  private pending = 0;
  /** A venda em mãos (no diário: um flip que falha a devolve). */
  private readonly loadedId = Scope.property(this.scope, 0);

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new SaleDetailScope()),
    );
  }

  override release(): void {
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new SaleDetailKeys(this.app, intent);
    // em toda chamada: quem decide o slot e quem é a lista é o nível de cima (regra 1)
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

  /** Volta à lista, como ela está (keys a partir do estado). */
  protected async onClose(): Promise<void> {
    await new SalesKeys(this.app).flip();
  }

  protected async onCancelSale(): Promise<void> {
    const id = this.scope.sale;
    if (id === undefined || !this.scope.canCancel) return;
    this.scope.cancelling = true;
    this.scope.error = undefined;
    try {
      this.show((await new SaleUpdate().id(id).cancel().run(apiSession())).sale);
      this.scope.receiptHtml = undefined;
    } catch (caught) {
      const message = apiFailureMessage(caught);
      if (message === undefined) throw caught;
      this.scope.error = message;
      return;
    } finally {
      this.scope.cancelling = false;
    }
    // quem mudou a venda avisa a lista (regra 17)
    await this.salesScreen?.refresh();
  }

  protected async onShowReceipt(): Promise<void> {
    const id = this.scope.sale;
    if (id === undefined) return;
    this.scope.loadingReceipt = true;
    try {
      const { receipt } = await new SaleReceiptGet().id(id).run(apiSession());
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
      const { sale } = await new SaleGet().id(id).run(apiSession());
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
      new SaleGet()
        .id(id)
        .run(apiSession())
        .then(({ sale }) => sale),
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
    scope.canCancel = sale.status === 'paga' && this.app.session?.user.profile === 'gerente';
    this.loadedId(sale.id);
  }

  private fail(caught: unknown): void {
    this.scope.loading = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.scope.error = message;
  }
}
