/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `sales` (recurso `/sales`: lista, exportação, rascunho do PDV, pagamento, recibo): a venda, as formas
 * de pagamento, os períodos da consulta, as linhas e os detalhes que a API devolve, o que o PDV manda e os erros comuns
 * às ações do assunto.
 */
import { type Page } from '../rest_types';
import { restError, RestErrors } from '../rest_error';

/** Formas de pagamento (vocabulário comum ao PDV e ao filtro de vendas). */
export const PAYMENT_METHODS = ['cash', 'pix', 'debit', 'credit', 'on_account'] as const;
/** Forma de pagamento. */
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Períodos aceitos em `periodo` (terminando hoje). */
export const SALE_PERIODS = ['today', '7d', '30d', 'month', '90d', '6m'] as const;
/** Período da consulta de vendas. */
export type SalePeriod = (typeof SALE_PERIODS)[number];

/** Situação de uma venda. */
export type SaleStatus = 'draft' | 'paid' | 'cancelled';

/** Venda (o rascunho é o carrinho do PDV). */
export interface Sale {
  id: number;
  unitId: number;
  cashId: number | null;
  sellerId: number;
  customerId: number | null;
  status: SaleStatus;
  items: { kind: 'product' | 'service'; refId: number; quantity: number; price: number; discount: number }[];
  payments: { method: PaymentMethod; amount: number; installments: number }[];
  /** Centavos. */
  total: number;
  at: string;
}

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

/**
 * Erros do assunto. Os específicos têm `reason`; os de validação de campo são o genérico `RestErrors.Validation`.
 */
export const SaleErrors = {
  /** A venda não existe ou é de unidade de outro usuário. */
  NotFound: restError(404, 'not_found', 'sales.not_found', 'venda inexistente'),
  /** O cliente indicado não existe. */
  CustomerMissing: restError(422, 'validation', 'sales.customer_missing', 'cliente inexistente'),
  /** Produto inexistente ou inativo num item. */
  ProductMissing: restError(422, 'validation', 'sales.product_missing', 'produto inexistente ou inativo'),
  /** Serviço inexistente num item. */
  ServiceMissing: restError(422, 'validation', 'sales.service_missing', 'serviço inexistente'),
  /** Desconto maior que o valor do item. */
  DiscountTooHigh: restError(422, 'validation', 'sales.discount_too_high', 'desconto maior que o item'),
  /** A venda já está cancelada. */
  AlreadyCancelled: restError(409, 'conflict', 'sales.already_cancelled', 'venda já cancelada'),
  /** Só o gerente estorna uma venda paga. */
  CancelManagerOnly: restError(403, 'forbidden', 'sales.cancel_manager_only', 'estorno sem ser gerente'),
  /** Só o rascunho se altera. */
  DraftOnly: restError(409, 'conflict', 'sales.draft_only', 'alterar venda que não é rascunho'),
  /** A venda já foi fechada (paga ou cancelada). */
  AlreadyClosed: restError(409, 'conflict', 'sales.already_closed', 'pagar venda que não é rascunho'),
  /** Venda sem itens. */
  NoItems: restError(422, 'validation', 'sales.no_items', 'pagar venda sem itens'),
  /** Parcelas só no crédito. */
  InstallmentsCredit: restError(422, 'validation', 'sales.installments_credit', 'parcelas fora do crédito'),
  /** Nenhum pagamento. */
  PaymentRequired: restError(422, 'validation', 'sales.payment_required', 'nenhum pagamento'),
  /** A soma dos pagamentos não fecha com o total. */
  PaymentSum: restError(422, 'validation', 'sales.payment_sum', 'pagamentos diferentes do total'),
  /** Fiado sem cliente na venda. */
  CreditNeedsCustomer: restError(422, 'validation', 'sales.credit_needs_customer', 'fiado sem cliente'),
  /** Sem caixa aberto na unidade hoje. */
  RegisterClosed: restError(409, 'conflict', 'sales.register_closed', 'sem caixa aberto'),
  /** Estoque insuficiente de um produto. */
  StockShort: restError(409, 'conflict', 'sales.stock_short', 'estoque insuficiente'),
  /** Campo inválido: genérico. */
  Invalid: RestErrors.Validation,
} as const;
