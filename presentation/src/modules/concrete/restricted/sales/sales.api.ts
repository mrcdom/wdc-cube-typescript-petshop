/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/vendas` (lista, detalhe, rascunho do PDV, pagamento, recibo) e o acompanhamento de
 * tarefas lentas (`/tarefas/:id`). Vive com o dono do vocabulário (vendas); o PDV e o caixa importam
 * daqui ("o PDV usa venda").
 */
import type { TaskStarted } from 'petshop-contract';
import { ApiError, writeSort, type PaymentMethod } from '../../../../domain/index';
import { apiSession, HttpClient } from '../../../../infra/index';
import { TaskGet } from 'petshop-api';
import type {
  SaleDetail,
  SaleItemInput,
  SalePayment,
  SalesExport,
  SalesPage,
  SalesQuery,
  Seller,
  TaskStatus,
} from './sales.types';

/**
 * A mensagem de uma falha da API, para mostrar na própria tela (com "tentar de novo"); `undefined`
 * se não é falha da API — um defeito, que vai ao aviso de erro da raiz.
 */
export function apiFailureMessage(caught: unknown): string | undefined {
  return caught instanceof ApiError ? caught.message : undefined;
}

/** Intervalo entre consultas a uma tarefa lenta, em ms. */
export const TASK_POLL_MS = 400;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Acesso ao recurso de vendas. */
export class SalesApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new SalesApi();

  readonly #http = HttpClient.INSTANCE;

  /** Uma página da lista. */
  async list(query: SalesQuery): Promise<SalesPage> {
    return this.#http.request<SalesPage>('GET', `/vendas?${this.#params(query, true)}`);
  }

  /** Todas as vendas da consulta (até o teto da API), na mesma ordem da lista. */
  async exportRows(query: SalesQuery): Promise<SalesExport> {
    return this.#http.request<SalesExport>('GET', `/vendas/exportacao?${this.#params(query, false)}`);
  }

  /** Uma venda, com os itens. */
  async get(id: number): Promise<SaleDetail> {
    return this.#http.request<SaleDetail>('GET', `/vendas/${id}`);
  }

  /** Abre um rascunho (o carrinho do PDV) na unidade. */
  async createDraft(unitId: number, customerId: number | undefined): Promise<SaleDetail> {
    return this.#http.request<SaleDetail>('POST', '/vendas', { unitId, customerId: customerId ?? null });
  }

  /** Troca os itens e/ou o cliente do rascunho (a lista de itens vai inteira). */
  async updateDraft(id: number, change: { items?: readonly SaleItemInput[]; customerId?: number | null }): Promise<SaleDetail> {
    return this.#http.request<SaleDetail>('PATCH', `/vendas/${id}`, change);
  }

  /** Cancela a venda (rascunho descartado, ou venda paga estornada pelo gerente). */
  async cancel(id: number): Promise<SaleDetail> {
    return this.#http.request<SaleDetail>('PATCH', `/vendas/${id}`, { status: 'cancelada' });
  }

  /** Pede o pagamento; a autorização é lenta e devolve a tarefa que a acompanha. */
  async pay(id: number, payments: readonly SalePayment[]): Promise<TaskStarted> {
    return this.#http.request<TaskStarted>('POST', `/vendas/${id}/pagamentos`, { payments });
  }

  /** Andamento de uma tarefa lenta. */
  async task(id: number): Promise<TaskStatus> {
    return (await new TaskGet().id(id).run(apiSession())).task;
  }

  /**
   * Acompanha a tarefa até o fim, avisando o andamento (0 a 1) a cada consulta. Devolve o estado
   * final (com `error` se a tarefa falhou).
   */
  async waitTask(id: number, onProgress: (progress: number) => void, interval = TASK_POLL_MS): Promise<TaskStatus> {
    for (;;) {
      const status = await this.task(id);
      onProgress(status.progress);
      if (status.done) return status;
      await wait(interval);
    }
  }

  /** O recibo, em HTML (documento inteiro). */
  async receipt(id: number): Promise<string> {
    return this.#http.text(`/vendas/${id}/recibo`);
  }

  /** Usuários (para o filtro de vendedor). */
  async sellers(): Promise<Seller[]> {
    return this.#http.request<Seller[]>('GET', '/usuarios');
  }

  #params(query: SalesQuery, paged: boolean): string {
    const params = new URLSearchParams({ unidade: String(query.unitId), periodo: query.period });
    if (query.sellerId !== undefined) params.set('vendedor', String(query.sellerId));
    if (query.method) params.set('forma', query.method satisfies PaymentMethod);
    const sort = writeSort(query.sort);
    if (sort) params.set('sort', sort);
    if (paged) {
      params.set('page', String(query.page));
      params.set('size', String(query.size));
    }
    return params.toString();
  }
}
