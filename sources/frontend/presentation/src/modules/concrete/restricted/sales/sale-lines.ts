/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Item and payment lines of a sale, for display (sale detail and POS).
 */
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { PAYMENT_METHOD_LABELS } from './sales.vocab';
import type { SaleItemDetail, SalePayment } from './sales.types';

/** Item line, ready for the grid. */
export interface SaleItemLine {
  /** Position in the sale (row id in the grid). */
  readonly key: string;
  readonly kind: SaleItemDetail['kind'];
  readonly refId: number;
  readonly name: string;
  readonly kindLabel: string;
  readonly quantity: number;
  /** Cents. */
  readonly price: number;
  readonly priceLabel: string;
  /** Discount in cents. */
  readonly discount: number;
  /** Discount in reais (the grid's editable field works in reais). */
  readonly discountAmount: number;
  readonly discountLabel: string;
  /** Cents. */
  readonly subtotal: number;
  readonly subtotalLabel: string;
}

/** The line of an item. */
export function saleItemLineOf(item: SaleItemDetail, index: number): SaleItemLine {
  return {
    key: String(index),
    kind: item.kind,
    refId: item.refId,
    name: item.name,
    kindLabel: item.kind === 'product' ? t('sales.kind.product') : t('sales.kind.service'),
    quantity: item.quantity,
    price: item.price,
    priceLabel: formatMoney(item.price),
    discount: item.discount,
    discountAmount: item.discount / 100,
    discountLabel: item.discount ? `− ${formatMoney(item.discount)}` : '',
    subtotal: item.subtotal,
    subtotalLabel: formatMoney(item.subtotal),
  };
}

/** A payment, for display ("Crédito 3x · R$ 120,00"). */
export function paymentLabelOf(payment: SalePayment): string {
  const method = PAYMENT_METHOD_LABELS[payment.method];
  const total = formatMoney(payment.amount);
  if (payment.installments <= 1) return t('sales.payment', { method, total });
  const amount = formatMoney(Math.round(payment.amount / payment.installments));
  return t('sales.paymentInstallments', { method, count: String(payment.installments), amount, total });
}
