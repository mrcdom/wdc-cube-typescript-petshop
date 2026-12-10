/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/pdv/pagamento` (Pagamento): forma, parcelas, troco e a autorização em andamento.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, PAYMENT_METHODS, type PaymentMethod } from '../../../../../domain/index';
import { parseMoneyText } from '../../sales/money-text';
import { t } from '../../../../../i18n/i18n';
import { paymentMethodOptions } from '../../sales/sales.vocab';

/** Maior número de parcelas no crédito. */
export const MAX_INSTALLMENTS = 12;

/** Menor parcela aceita, em centavos (R$ 10,00). */
export const MIN_INSTALLMENT = 1000;

/** Diálogo de pagamento (`/loja/pdv/pagamento`). */
@Observable
export class PosPaymentScope extends Scope {
  @observe() title = t('pos.payment.title');
  /** Venda (do endereço, a do PDV). */
  @observe() sale?: number;
  /** Forma (do endereço); sem ela, nenhuma escolhida. */
  @observe() method?: PaymentMethod;
  @observe() loading = false;
  /** Falha da carga, recusa do cartão ou recusa do servidor. */
  @observe() error = '';

  /** Total da venda, em centavos. */
  @observe() total = 0;
  @observe() itemCount = 0;
  @observe() customerName = '';
  /** Parcelas (crédito). */
  @observe() installments = 1;
  /** Valor recebido em dinheiro (espelho). */
  @observe() receivedText = '';

  /** Autorização em andamento (a janela de progresso aparece). */
  @observe() authorizing = false;
  /** Andamento da autorização, de 0 a 1. */
  @observe() progress = 0;

  onSelectMethod = Scope.ASYNC_ACTION_NUMBER;
  onSelectInstallments = Scope.ASYNC_ACTION_NUMBER;
  onSyncReceived = Scope.SYNC_ACTION_STRING;
  onConfirm = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta ao carrinho). */
  onClose = Scope.ASYNC_ACTION;

  /** Formas, como rótulos. */
  get methodOptions(): readonly string[] {
    return paymentMethodOptions();
  }

  /** Posição da forma em {@link methodOptions}; -1 sem forma. */
  get methodIndex(): number {
    return this.method ? PAYMENT_METHODS.indexOf(this.method) : -1;
  }

  get totalLabel(): string {
    return formatMoney(this.total);
  }

  /** Resumo da venda ("Venda nº 12 · 3 itens · Cliente: Ana"). */
  get summary(): string {
    const items = t('pos.items', { count: this.itemCount });
    const sale = this.sale ? t('pos.saleNumber', { id: String(this.sale) }) : '';
    return [sale, items, this.customerName && t('pos.customer', { name: this.customerName })]
      .filter(Boolean)
      .join(' · ');
  }

  /** Parcelas possíveis (1 até a menor parcela aceita). */
  get maxInstallments(): number {
    return Math.max(1, Math.min(MAX_INSTALLMENTS, Math.floor(this.total / MIN_INSTALLMENT)));
  }

  /** Opções de parcelamento ("3x de R$ 40,00"). */
  get installmentOptions(): string[] {
    return Array.from({ length: this.maxInstallments }, (_, index) => {
      const n = index + 1;
      return n === 1
        ? t('pos.payment.upFront', { total: formatMoney(this.total) })
        : t('pos.payment.installment', { count: String(n), amount: formatMoney(Math.round(this.total / n)) });
    });
  }

  /** Recebido em dinheiro, em centavos. */
  get received(): number | undefined {
    return parseMoneyText(this.receivedText);
  }

  /** Troco, para leitura. */
  get changeLabel(): string {
    const received = this.received;
    if (received === undefined) return '';
    if (received < this.total) return t('pos.payment.missing', { amount: formatMoney(this.total - received) });
    return t('pos.payment.change', { amount: formatMoney(received - this.total) });
  }

  /** Fiado sem cliente não pode. */
  get needsCustomer(): boolean {
    return this.method === 'fiado' && !this.customerName;
  }

  /** O que impede confirmar, para leitura; vazio se pode. */
  get blocker(): string {
    if (this.loading || this.total <= 0) return '';
    if (!this.method) return t('pos.payment.chooseMethod');
    if (this.needsCustomer) return t('pos.payment.needsCustomer');
    if (this.method === 'dinheiro') {
      const received = this.received;
      if (received === undefined) return t('pos.payment.informReceived');
      if (received < this.total) return t('pos.payment.receivedLess');
    }
    return '';
  }

  /** Pode confirmar. */
  get canConfirm(): boolean {
    return !this.loading && !this.authorizing && this.total > 0 && !!this.method && !this.blocker;
  }

  /** Situação da autorização, para leitura. */
  get authStatus(): string {
    if (this.progress < 0.35) return t('pos.payment.connecting');
    if (this.progress < 0.75) return t('pos.payment.waiting');
    return t('pos.payment.confirming');
  }

  /** Texto da janela de autorização. */
  get authMessage(): string {
    const card = this.method === 'credito' || this.method === 'debito';
    const amount = formatMoney(this.total);
    return card ? t('pos.payment.authCard', { amount }) : t('pos.payment.authOther', { amount });
  }
}
