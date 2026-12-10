/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Formas das respostas do recurso `/vendas` (o PDV e o caixa também as usam).
 */
import type { Page, PaymentMethod, Sale, SortTerm } from '../../../../domain/index';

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

/** Consulta à lista de vendas. */
export interface SalesQuery {
  /** Unidade. */
  unitId: number;
  /** Período (código da API). */
  period: string;
  /** Vendedor. */
  sellerId?: number | undefined;
  /** Forma de pagamento. */
  method?: PaymentMethod | undefined;
  /** Página, a partir de 0. */
  page: number;
  /** Linhas por página. */
  size: number;
  /** Ordem. */
  sort: readonly SortTerm[];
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

/** Andamento de uma tarefa lenta (`/tarefas/:id`). */
export interface TaskStatus {
  id: number;
  kind: string;
  /** De 0 a 1. */
  progress: number;
  done: boolean;
  /** Mensagem de falha, quando a tarefa terminou com erro. */
  error?: string;
  /** Resultado, quando terminou bem. */
  result?: unknown;
}

/** Usuário que pode aparecer como vendedor. */
export interface Seller {
  id: number;
  name: string;
  profile: string;
  unitIds: number[];
}
