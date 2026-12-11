/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/pos/payment` (Payment): method, installments, change and the authorization in progress.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, PAYMENT_METHODS, type PaymentMethod } from '../../../../../domain/index';
import { parseMoneyText } from '../../sales/money-text';
import { t } from '../../../../../i18n/i18n';
import { paymentMethodOptions } from '../../sales/sales.vocab';

/** Largest number of installments on credit. */
export const MAX_INSTALLMENTS = 12;

/** Smallest accepted installment, in cents (R$ 10,00). */
export const MIN_INSTALLMENT = 1000;

/** Payment dialog (`/store/pos/payment`). */
@Observable
export class PosPaymentScope extends Scope {
  @observe() title = t('pos.payment.title');
  /** Sale (from the address, the POS's one). */
  @observe() sale?: number;
  /** Method (from the address); without it, none chosen. */
  @observe() method?: PaymentMethod;
  @observe() loading = false;
  /** Load failure, card declined or server refusal. */
  @observe() error = '';

  /** Sale total, in cents. */
  @observe() total = 0;
  @observe() itemCount = 0;
  @observe() customerName = '';
  /** Installments (credit). */
  @observe() installments = 1;
  /** Amount received in cash (mirror). */
  @observe() receivedText = '';

  /** Authorization in progress (the progress window shows). */
  @observe() authorizing = false;
  /** Progress of the authorization, from 0 to 1. */
  @observe() progress = 0;

  onSelectMethod = Scope.ASYNC_ACTION_NUMBER;
  onSelectInstallments = Scope.ASYNC_ACTION_NUMBER;
  onSyncReceived = Scope.SYNC_ACTION_STRING;
  onConfirm = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the cart). */
  onClose = Scope.ASYNC_ACTION;

  /** Methods, as labels. */
  get methodOptions(): readonly string[] {
    return paymentMethodOptions();
  }

  /** Position of the method in {@link methodOptions}; -1 without a method. */
  get methodIndex(): number {
    return this.method ? PAYMENT_METHODS.indexOf(this.method) : -1;
  }

  get totalLabel(): string {
    return formatMoney(this.total);
  }

  /** Sale summary ("Venda nº 12 · 3 itens · Cliente: Ana"). */
  get summary(): string {
    const items = t('pos.items', { count: this.itemCount });
    const sale = this.sale ? t('pos.saleNumber', { id: String(this.sale) }) : '';
    return [sale, items, this.customerName && t('pos.customer', { name: this.customerName })].filter(Boolean).join(' · ');
  }

  /** Possible installments (1 up to the smallest accepted installment). */
  get maxInstallments(): number {
    return Math.max(1, Math.min(MAX_INSTALLMENTS, Math.floor(this.total / MIN_INSTALLMENT)));
  }

  /** Installment options ("3x de R$ 40,00"). */
  get installmentOptions(): string[] {
    return Array.from({ length: this.maxInstallments }, (_, index) => {
      const n = index + 1;
      return n === 1
        ? t('pos.payment.upFront', { total: formatMoney(this.total) })
        : t('pos.payment.installment', { count: String(n), amount: formatMoney(Math.round(this.total / n)) });
    });
  }

  /** Received in cash, in cents. */
  get received(): number | undefined {
    return parseMoneyText(this.receivedText);
  }

  /** Change, for display. */
  get changeLabel(): string {
    const received = this.received;
    if (received === undefined) return '';
    if (received < this.total) return t('pos.payment.missing', { amount: formatMoney(this.total - received) });
    return t('pos.payment.change', { amount: formatMoney(received - this.total) });
  }

  /** On account without a customer is not allowed. */
  get needsCustomer(): boolean {
    return this.method === 'on_account' && !this.customerName;
  }

  /** What prevents confirming, for display; empty if it can. */
  get blocker(): string {
    if (this.loading || this.total <= 0) return '';
    if (!this.method) return t('pos.payment.chooseMethod');
    if (this.needsCustomer) return t('pos.payment.needsCustomer');
    if (this.method === 'cash') {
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

  /** Status of the authorization, for display. */
  get authStatus(): string {
    if (this.progress < 0.35) return t('pos.payment.connecting');
    if (this.progress < 0.75) return t('pos.payment.waiting');
    return t('pos.payment.confirming');
  }

  /** Text of the authorization window. */
  get authMessage(): string {
    const card = this.method === 'credit' || this.method === 'debit';
    const amount = formatMoney(this.total);
    return card ? t('pos.payment.authCard', { amount }) : t('pos.payment.authOther', { amount });
  }
}
