/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/pos/receipt` (Recibo): o recibo da venda paga, para imprimir.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../../i18n/i18n';

/** Diálogo do recibo (`/store/pos/receipt`). */
@Observable
export class PosReceiptScope extends Scope {
  @observe() title = t('pos.receipt.title');
  /** Venda (do endereço). */
  @observe() receiptSale?: number;
  @observe() loading = false;
  @observe() error = '';
  /** O recibo em HTML (documento inteiro, gerado pela API). */
  @observe() html = '';

  /** Fecha o recibo e volta ao PDV, pronto para a próxima venda. */
  onClose = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;
}
