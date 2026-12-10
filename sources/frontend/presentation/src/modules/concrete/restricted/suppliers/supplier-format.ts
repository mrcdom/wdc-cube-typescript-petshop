/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vocabulário dos fornecedores: CNPJ, situação dos pedidos e montagem das linhas.
 */
import { formatCnpj, formatDate, formatMoney, formatPhone } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import type { OrderRow, OrderStatus, SupplierRow } from './suppliers.types';

/** Nome de cada situação de pedido. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  get rascunho() {
    return t('suppliers.orderStatus.rascunho');
  },
  get enviado() {
    return t('suppliers.orderStatus.enviado');
  },
  get recebido() {
    return t('suppliers.orderStatus.recebido');
  },
};

/** CNPJ com os dígitos verificadores certos. */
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

/** Linha da grade de fornecedores. */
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

/** Linha da grade de pedidos na ficha. */
export interface OrderGridRow {
  id: number;
  number: string;
  date: string;
  status: OrderStatus;
  statusLabel: string;
  itemCount: number;
  /** Reais (a grade formata como moeda). */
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
