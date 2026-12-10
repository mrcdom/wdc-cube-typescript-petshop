/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Colunas da lista de vendas: a lista de ordenáveis (ao lado das colunas, regra 10), a linha para a
 * grade e o CSV da exportação (conteúdo montado aqui, testável sem navegador; salvar é da plataforma).
 */
import { formatDateTime, formatMoney, type SortTerm } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { describeMethods, SALE_STATUS_LABELS, type SaleStatus } from './sales.vocab';
import type { SaleSummary } from './sales.types';

/** Campos que a lista ordena (os nomes da API, que são também os ids das colunas da grade). */
export const SALES_SORTABLE = ['id', 'at', 'customerName', 'sellerName', 'itemCount', 'status', 'total'] as const;

/** A ordem padrão (fica fora do endereço). */
export const DEFAULT_SALES_SORT: readonly SortTerm[] = [{ field: 'at', desc: true }];

/** Linhas por página da lista. */
export const SALES_PAGE_SIZE = 25;

/** Linha da grade de vendas: o número cru e o texto de leitura. */
export interface SaleLine {
  /** Número da venda (também o id da linha). */
  readonly id: number;
  /** Data e hora ISO. */
  readonly at: string;
  readonly atLabel: string;
  readonly customerName: string;
  readonly sellerName: string;
  readonly itemCount: number;
  readonly methodsLabel: string;
  readonly status: SaleStatus;
  readonly statusLabel: string;
  /** Centavos. */
  readonly total: number;
  readonly totalLabel: string;
}

/** A linha da grade para uma venda. */
export function saleLineOf(sale: SaleSummary): SaleLine {
  const installments = Math.max(1, ...sale.payments.map((payment) => payment.installments));
  return {
    id: sale.id,
    at: sale.at,
    atLabel: formatDateTime(sale.at),
    customerName: sale.customerName || '—',
    sellerName: sale.sellerName,
    itemCount: sale.itemCount,
    methodsLabel: describeMethods(sale.methods, installments),
    status: sale.status,
    statusLabel: SALE_STATUS_LABELS[sale.status],
    total: sale.total,
    totalLabel: formatMoney(sale.total),
  };
}

/** Separador do CSV (o Excel em português espera ponto e vírgula). */
const SEPARATOR = ';';

/** Valor em reais com vírgula decimal, sem separador de milhar ("1234,50"), para planilhas. */
function csvMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * O CSV das vendas: cabeçalho, uma linha por venda (valores crus: data ISO legível, valor em reais),
 * com BOM para o Excel reconhecer o UTF-8 e quebras `\r\n`.
 */
export function salesCsv(sales: readonly SaleSummary[]): string {
  const header = (['number', 'date', 'unit', 'seller', 'customer', 'items', 'methods', 'status', 'total'] as const).map((column) =>
    t(`sales.csv.${column}`),
  );
  const lines = sales.map((sale) => {
    const line = saleLineOf(sale);
    return [
      sale.id,
      sale.at.replace('T', ' '),
      sale.unitName,
      sale.sellerName,
      sale.customerName,
      sale.itemCount,
      line.methodsLabel,
      line.statusLabel,
      csvMoney(sale.total),
    ];
  });
  return `﻿${[header, ...lines].map((fields) => fields.map(csvField).join(SEPARATOR)).join('\r\n')}\r\n`;
}
