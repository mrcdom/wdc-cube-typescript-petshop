/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/vendas/detalhe` (Venda): cabeçalho, itens, pagamentos, recibo e cancelamento.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';
import type { SaleItemLine } from '../sale-lines';
import type { SaleStatus } from '../sales.vocab';

/** Diálogo da venda (`/loja/vendas/detalhe`). */
@Observable
export class SaleDetailScope extends Scope {
  @observe() title = t('sales.detail.title');
  /** Número da venda (do endereço). */
  @observe() sale?: number;
  @observe() loading = false;
  /** Falha da carga ou do cancelamento. */
  @observe() error?: string;

  @observe() atLabel = '';
  @observe() unitName = '';
  @observe() sellerName = '';
  @observe() customerName = '';
  @observe() status?: SaleStatus;
  @observe() statusLabel = '';
  @observe() totalLabel = '';
  @observe() items: SaleItemLine[] = [];
  /** Pagamentos, para leitura. */
  @observe() payments: string[] = [];
  /** Quem está pode cancelar esta venda (gerente, venda paga). */
  @observe() canCancel = false;
  @observe() cancelling = false;
  /** O recibo em HTML (documento inteiro), quando pedido. */
  @observe() receiptHtml?: string;
  @observe() loadingReceipt = false;

  /** Fecha o diálogo (volta à lista como ela estava). */
  onClose = Scope.ASYNC_ACTION;
  /** Cancela a venda (a view confirma antes). */
  onCancelSale = Scope.ASYNC_ACTION;
  /** Mostra o recibo. */
  onShowReceipt = Scope.ASYNC_ACTION;
  /** Volta aos itens. */
  onHideReceipt = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Cabeçalho, para leitura ("04/12/2026 10:31 · São Paulo · vendedor Ana"). */
  get headline(): string {
    return [this.atLabel, this.unitName, this.sellerName && t('sales.detail.seller', { name: this.sellerName })].filter(Boolean).join(' · ');
  }

  /** Cliente, para leitura. */
  get customerLabel(): string {
    return this.customerName ? t('sales.detail.customer', { name: this.customerName }) : t('sales.detail.noCustomer');
  }
}
