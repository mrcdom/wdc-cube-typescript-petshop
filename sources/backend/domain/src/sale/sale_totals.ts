/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { PaymentMethod, Sale, SaleStatus } from 'petshop-shared-api';

/** Cash amount of a sale (what goes into the drawer). */
export function cashOf(sale: { status: SaleStatus; payments: readonly { method: PaymentMethod; amount: number }[] }): number {
  return sale.status === 'paid' ? sale.payments.filter((p) => p.method === 'cash').reduce((sum, p) => sum + p.amount, 0) : 0;
}

/** Total of a sale from its items. */
export function totalOf(items: Sale['items']): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity - item.discount, 0);
}
