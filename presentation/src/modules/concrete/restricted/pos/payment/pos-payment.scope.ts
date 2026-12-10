/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/pdv/pagamento` (Pagamento): forma, parcelas, troco e a autorização em andamento.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, PAYMENT_METHODS, type PaymentMethod } from '../../../../../domain/index';
import { parseMoneyText } from '../../sales/money-text';
import { PAYMENT_METHOD_OPTIONS } from '../../sales/sales.vocab';

/** Maior número de parcelas no crédito. */
export const MAX_INSTALLMENTS = 12;

/** Menor parcela aceita, em centavos (R$ 10,00). */
export const MIN_INSTALLMENT = 1000;

/** Diálogo de pagamento (`/loja/pdv/pagamento`). */
@Observable
export class PosPaymentScope extends Scope {
  @observe() title = 'Pagamento';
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
    return PAYMENT_METHOD_OPTIONS;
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
    const items = this.itemCount === 1 ? '1 item' : `${this.itemCount} itens`;
    return [this.sale ? `Venda nº ${this.sale}` : '', items, this.customerName && `Cliente: ${this.customerName}`]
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
      return n === 1 ? `À vista · ${formatMoney(this.total)}` : `${n}x de ${formatMoney(Math.round(this.total / n))} sem juros`;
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
    if (received < this.total) return `Faltam ${formatMoney(this.total - received)}`;
    return `Troco: ${formatMoney(received - this.total)}`;
  }

  /** Fiado sem cliente não pode. */
  get needsCustomer(): boolean {
    return this.method === 'fiado' && !this.customerName;
  }

  /** O que impede confirmar, para leitura; vazio se pode. */
  get blocker(): string {
    if (this.loading || this.total <= 0) return '';
    if (!this.method) return 'Escolha a forma de pagamento.';
    if (this.needsCustomer) return 'Venda fiado exige o cliente: identifique-o no PDV.';
    if (this.method === 'dinheiro') {
      const received = this.received;
      if (received === undefined) return 'Informe o valor recebido.';
      if (received < this.total) return 'O valor recebido é menor que o total.';
    }
    return '';
  }

  /** Pode confirmar. */
  get canConfirm(): boolean {
    return !this.loading && !this.authorizing && this.total > 0 && !!this.method && !this.blocker;
  }

  /** Situação da autorização, para leitura. */
  get authStatus(): string {
    if (this.progress < 0.35) return 'Conectando à operadora…';
    if (this.progress < 0.75) return 'Aguardando autorização…';
    return 'Confirmando a transação…';
  }

  /** Texto da janela de autorização. */
  get authMessage(): string {
    const card = this.method === 'credito' || this.method === 'debito';
    return card ? `Autorizando ${formatMoney(this.total)} no cartão` : `Registrando o pagamento de ${formatMoney(this.total)}`;
  }
}
