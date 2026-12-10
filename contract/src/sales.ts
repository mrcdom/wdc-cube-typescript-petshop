/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/vendas` (lista, detalhe, rascunho do PDV, pagamento) e `/caixas` (o caixa do dia).
 */
import type { CashRegister, PaymentMethod, Sale } from './model';
import type { Page } from './paging';

/** Item de venda. */
export type SaleItem = Sale['items'][number];

/** Pagamento de uma venda. */
export type SalePayment = Sale['payments'][number];

/** Venda com nomes e contagem de itens (linha da lista). */
export interface SaleSummary extends Omit<Sale, 'items'> {
  /** Nome de quem vendeu. */
  sellerName: string;
  /** Nome do cliente, ou vazio. */
  customerName: string;
  /** Nome da unidade. */
  unitName: string;
  /** Soma das quantidades. */
  itemCount: number;
  /** Formas usadas, sem repetição. */
  methods: PaymentMethod[];
}

/** Item com o nome e o subtotal. */
export interface SaleItemDetail extends SaleItem {
  /** Nome do produto ou serviço. */
  name: string;
  /** Preço × quantidade − desconto, em centavos. */
  subtotal: number;
}

/** Venda com os itens. */
export interface SaleDetail extends SaleSummary {
  /** Itens, com nome e subtotal. */
  items: SaleItemDetail[];
}

/** Página da lista de vendas, com a soma das pagas da consulta inteira. */
export interface SalesPage extends Page<SaleSummary> {
  /** Total das vendas pagas da consulta (todas as páginas), em centavos. */
  sum: number;
}

/** Todas as vendas da consulta, para exportar. */
export interface SalesExport {
  /** Vendas (até o teto da API), na ordem pedida. */
  items: SaleSummary[];
  /** Quantas a consulta tem (pode passar do teto). */
  total: number;
  /** Total das pagas, em centavos. */
  sum: number;
}

/** O que o PDV manda de cada item (o preço é do catálogo, no servidor). */
export interface SaleItemInput {
  kind: SaleItem['kind'];
  refId: number;
  quantity: number;
  /** Desconto em centavos. */
  discount: number;
  /** Porte, para o preço de um serviço novo; sem ele, o servidor mantém o preço que o item tinha. */
  size?: string | undefined;
}

/** Movimento de caixa. */
export type CashMovement = CashRegister['movements'][number];

/** Tipo de movimento de caixa. */
export type CashMovementKind = CashMovement['kind'];

/** Caixa com os totais do dia (o que a API devolve). */
export interface CashSummary extends CashRegister {
  /** Nome da unidade. */
  unitName: string;
  /** Vendas pagas no caixa. */
  saleCount: number;
  /** Recebido por forma, em centavos. */
  byMethod: Record<PaymentMethod, number>;
  /** Vendas em dinheiro, em centavos. */
  cashSales: number;
  /** Dinheiro esperado na gaveta: abertura + vendas em dinheiro + suprimentos − sangrias. */
  expected: number;
}
