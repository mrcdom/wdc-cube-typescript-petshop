/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Suppliers vocabulary: CNPJ, order statuses and the assembly of the rows.
 */
import { formatCnpj, formatDate, formatMoney, formatPhone } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { OrderRow, OrderStatus, SupplierRow } from './suppliers.types';

/** Name of each order status. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  get draft() {
    return t('suppliers.orderStatus.draft');
  },
  get sent() {
    return t('suppliers.orderStatus.sent');
  },
  get received() {
    return t('suppliers.orderStatus.received');
  },
};

/** CNPJ with the correct check digits. */
export function isValidCnpj(cnpj: string): boolean {
  const d = cnpj.replace(/\D/g, '');
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const check = (length: number) => {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = weights.reduce((total, weight, i) => total + Number(d[i]) * weight, 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return check(12) === Number(d[12]) && check(13) === Number(d[13]);
}

/** Supplier grid row. */
export interface SupplierGridRow {
  id: number;
  name: string;
  cnpj: string;
  contact: string;
  phone: string;
  leadDays: number;
  leadLabel: string;
  productCount: number;
  openOrders: number;
}

export function supplierGridRow(row: SupplierRow): SupplierGridRow {
  const contact = row.contacts[0];
  return {
    id: row.id,
    name: row.name,
    cnpj: formatCnpj(row.cnpj),
    contact: contact?.name ?? '',
    phone: contact ? formatPhone(contact.phone) : '',
    leadDays: row.leadDays,
    leadLabel: t('suppliers.leadDays', { count: row.leadDays }),
    productCount: row.productCount,
    openOrders: row.openOrders,
  };
}

/** Order grid row in the record. */
export interface OrderGridRow {
  id: number;
  number: string;
  date: string;
  status: OrderStatus;
  statusLabel: string;
  itemCount: number;
  /** Reais (the grid formats it as money). */
  total: number;
  totalText: string;
}

export function orderGridRow(order: OrderRow): OrderGridRow {
  return {
    id: order.id,
    number: `PC-${String(order.id).padStart(5, '0')}`,
    date: formatDate(order.createdAt),
    status: order.status,
    statusLabel: ORDER_STATUS_LABELS[order.status],
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    total: order.total / 100,
    totalText: formatMoney(order.total),
  };
}
