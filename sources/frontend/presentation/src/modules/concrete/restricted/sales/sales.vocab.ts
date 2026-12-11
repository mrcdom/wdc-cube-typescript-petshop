/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sales vocabulary: list periods, labels of the payment methods and of the statuses. The POS and
 * the cash register read from here.
 */
import { PERIOD_LABELS, PERIODS, type Period } from '../../../../components/period-picker/period';
import { PAYMENT_METHODS, type PaymentMethod, type Sale } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';

/** Periods accepted by the sales list: those of the period picker (the API codes). */
export const SALE_PERIODS = PERIODS;

/** Period of the sales list. */
export type SalePeriod = Period;

/** The default period (stays out of the address). */
export const DEFAULT_SALE_PERIOD: SalePeriod = '7d';

/** Label of each period. */
export const SALE_PERIOD_LABELS: Record<SalePeriod, string> = PERIOD_LABELS;

/** Label of each payment method. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  get cash() {
    return t('sales.method.cash');
  },
  get pix() {
    return t('sales.method.pix');
  },
  get debit() {
    return t('sales.method.debit');
  },
  get credit() {
    return t('sales.method.credit');
  },
  get on_account() {
    return t('sales.method.on_account');
  },
};

/** The methods, in the order of {@link PAYMENT_METHODS}, as labels (in the current language). */
export function paymentMethodOptions(): readonly string[] {
  return PAYMENT_METHODS.map((method) => PAYMENT_METHOD_LABELS[method]);
}

/** Status of a sale. */
export type SaleStatus = Sale['status'];

/** Label of each status. */
export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  get draft() {
    return t('sales.status.draft');
  },
  get paid() {
    return t('sales.status.paid');
  },
  get cancelled() {
    return t('sales.status.cancelled');
  },
};

/** Methods of a sale, for display ("Pix + Dinheiro"). */
export function describeMethods(methods: readonly PaymentMethod[], installments = 1): string {
  const text = methods.map((method) => PAYMENT_METHOD_LABELS[method]).join(' + ');
  return installments > 1 ? `${text} ${installments}x` : text;
}
