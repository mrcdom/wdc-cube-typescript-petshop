/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vocabulário de vendas: períodos da lista, rótulos das formas de pagamento e das situações. O PDV e
 * o caixa leem daqui.
 */
import { PERIOD_LABELS, PERIODS, type Period } from '../../../../components/period-picker/period';
import { PAYMENT_METHODS, type PaymentMethod, type Sale } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';

/** Períodos aceitos pela lista de vendas: os do seletor de período (os códigos da API). */
export const SALE_PERIODS = PERIODS;

/** Período da lista de vendas. */
export type SalePeriod = Period;

/** O período padrão (fica fora do endereço). */
export const DEFAULT_SALE_PERIOD: SalePeriod = '7d';

/** Rótulo de cada período. */
export const SALE_PERIOD_LABELS: Record<SalePeriod, string> = PERIOD_LABELS;

/** Rótulo de cada forma de pagamento. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  get dinheiro() {
    return t('sales.method.dinheiro');
  },
  get pix() {
    return t('sales.method.pix');
  },
  get debito() {
    return t('sales.method.debito');
  },
  get credito() {
    return t('sales.method.credito');
  },
  get fiado() {
    return t('sales.method.fiado');
  },
};

/** As formas, na ordem de {@link PAYMENT_METHODS}, como rótulos (no idioma atual). */
export function paymentMethodOptions(): readonly string[] {
  return PAYMENT_METHODS.map((method) => PAYMENT_METHOD_LABELS[method]);
}

/** Situação de uma venda. */
export type SaleStatus = Sale['status'];

/** Rótulo de cada situação. */
export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  get rascunho() {
    return t('sales.status.rascunho');
  },
  get paga() {
    return t('sales.status.paga');
  },
  get cancelada() {
    return t('sales.status.cancelada');
  },
};

/** Formas de uma venda, para leitura ("Pix + Dinheiro"). */
export function describeMethods(methods: readonly PaymentMethod[], installments = 1): string {
  const text = methods.map((method) => PAYMENT_METHOD_LABELS[method]).join(' + ');
  return installments > 1 ? `${text} ${installments}x` : text;
}
