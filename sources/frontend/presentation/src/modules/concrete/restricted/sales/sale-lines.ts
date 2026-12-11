/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linhas de itens e de pagamentos de uma venda, para leitura (detalhe da venda e PDV).
 */
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { PAYMENT_METHOD_LABELS } from './sales.vocab';
import type { SaleItemDetail, SalePayment } from './sales.types';

/** Linha de item, pronta para a grade. */
export interface SaleItemLine {
  /** Posição na venda (id da linha na grade). */
  readonly key: string;
  readonly kind: SaleItemDetail['kind'];
  readonly refId: number;
  readonly name: string;
  readonly kindLabel: string;
  readonly quantity: number;
  /** Centavos. */
  readonly price: number;
  readonly priceLabel: string;
  /** Desconto em centavos. */
  readonly discount: number;
  /** Desconto em reais (o campo editável da grade trabalha em reais). */
  readonly discountAmount: number;
  readonly discountLabel: string;
  /** Centavos. */
  readonly subtotal: number;
  readonly subtotalLabel: string;
}

/** A linha de um item. */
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

/** Um pagamento, para leitura ("Crédito 3x · R$ 120,00"). */
export function paymentLabelOf(payment: SalePayment): string {
  const method = PAYMENT_METHOD_LABELS[payment.method];
  const total = formatMoney(payment.amount);
  if (payment.installments <= 1) return t('sales.payment', { method, total });
  const amount = formatMoney(Math.round(payment.amount / payment.installments));
  return t('sales.paymentInstallments', { method, count: String(payment.installments), amount, total });
}
