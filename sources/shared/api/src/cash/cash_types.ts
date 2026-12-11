/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `cash` (recurso `/cash-registers`): o caixa do dia de cada unidade, os movimentos (sangria, suprimento), os
 * totais que a API devolve e os erros comuns às ações do assunto.
 */
import { restError, RestErrors } from '../rest_error';
import type { PaymentMethod } from '../sales/sale_types';

/** Caixa do dia de uma unidade. */
export interface CashRegister {
  id: number;
  unitId: number;
  date: string;
  opening: number;
  movements: { kind: 'withdrawal' | 'top_up'; amount: number; at: string; note: string }[];
  closing: number | null;
  difference: number | null;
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

/** Erros do assunto. */
export const CashErrors = {
  /** O caixa não existe ou é de unidade de outro usuário. */
  NotFound: restError(404, 'nao_encontrado', 'cash.not_found', 'caixa inexistente'),
  /** Já há caixa hoje na unidade. */
  AlreadyOpen: restError(409, 'conflito', 'cash.already_open', 'caixa do dia já aberto'),
  /** O caixa já foi fechado. */
  AlreadyClosed: restError(409, 'conflito', 'cash.already_closed', 'caixa já fechado'),
  /** Sangria maior que o dinheiro esperado na gaveta. */
  WithdrawalTooHigh: restError(409, 'conflito', 'cash.withdrawal_too_high', 'sangria maior que o esperado'),
  /**
   * Há vendas em rascunho no dia: o fechamento pede confirmação (`force`). Código próprio, para o cliente decidir
   * sem ler o texto (que vem no idioma de quem pede).
   */
  DraftSales: restError(409, 'vendas_em_rascunho', 'cash.drafts_pending', 'vendas em rascunho no dia'),
  /** Campo inválido: genérico. */
  Invalid: RestErrors.Validation,
} as const;
