/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/caixas`: o caixa do dia de cada unidade (abertura, sangria/suprimento, fechamento).
 */
import type { CashMovementKind, CashSummary } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';

export type { CashMovement, CashMovementKind, CashSummary } from 'petshop-contract';

/** Acesso ao recurso de caixas. */
export class CashApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new CashApi();

  readonly #http = HttpClient.INSTANCE;

  /** Caixas da unidade: os dos últimos 30 dias, ou só o da data dada. Mais novo primeiro. */
  async list(unitId: number, date?: string): Promise<CashSummary[]> {
    const params = new URLSearchParams({ unidade: String(unitId) });
    if (date) params.set('data', date);
    return this.#http.request<CashSummary[]>('GET', `/caixas?${params.toString()}`);
  }

  /** Um caixa. */
  async get(id: number): Promise<CashSummary> {
    return this.#http.request<CashSummary>('GET', `/caixas/${id}`);
  }

  /** Abre o caixa de hoje na unidade. */
  async open(unitId: number, opening: number): Promise<CashSummary> {
    return this.#http.request<CashSummary>('POST', '/caixas', { unitId, opening });
  }

  /** Registra uma sangria ou um suprimento. */
  async move(id: number, kind: CashMovementKind, amount: number, note: string): Promise<CashSummary> {
    return this.#http.request<CashSummary>('POST', `/caixas/${id}/movimentos`, { kind, amount, note });
  }

  /** Fecha o caixa com o valor contado; `force` fecha mesmo com vendas em rascunho no dia. */
  async close(id: number, counted: number, force: boolean): Promise<CashSummary> {
    return this.#http.request<CashSummary>('POST', `/caixas/${id}/fechamento`, { counted, force });
  }
}
