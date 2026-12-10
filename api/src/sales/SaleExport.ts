/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /vendas/exportacao` — todas as vendas da consulta (até o teto da API), ordenadas, para a apresentação montar o
 * CSV. Mesmos filtros e ordem da lista, sem página. Responde JSON (como antes): o CSV é montado no cliente.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { SaleErrors, type PaymentMethod, type SalePeriod, type SaleStatus, type SalesExport } from './sale_types';

/** Todas as vendas da consulta. */
export class SaleExport extends RestAction<SaleExport.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/vendas/exportacao' };

  /** Unidade (`unidade`); ausente: todas as do usuário. */
  unit(unitId: number | undefined): this {
    this.queryParams['unidade'] = unitId;
    return this;
  }

  /** Período terminando hoje (`periodo`). */
  period(period: SalePeriod | undefined): this {
    this.queryParams['periodo'] = period;
    return this;
  }

  /** Intervalo de datas (`de`/`ate`, inclusive); `de` prevalece sobre o período. */
  between(from: string | undefined, to: string | undefined): this {
    this.queryParams['de'] = from;
    this.queryParams['ate'] = to;
    return this;
  }

  /** Vendedor (`vendedor`). */
  seller(sellerId: number | undefined): this {
    this.queryParams['vendedor'] = sellerId;
    return this;
  }

  /** Forma de pagamento (`forma`). */
  method(method: PaymentMethod | undefined): this {
    this.queryParams['forma'] = method;
    return this;
  }

  /** Situação (`situacao`); ausente: todas menos os rascunhos. */
  saleStatus(status: SaleStatus | undefined): this {
    this.queryParams['situacao'] = status;
    return this;
  }

  /** Cliente (`tutor`). */
  customer(customerId: number | undefined): this {
    this.queryParams['tutor'] = customerId;
    return this;
  }

  /** Busca por número, cliente ou vendedor (`q`). */
  search(text: string | undefined): this {
    this.queryParams['q'] = text || undefined;
    return this;
  }

  /** Ordem (`sort=campo:asc,...`); vazia: mais novas primeiro. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined;
    return this;
  }

  protected override decode(reply: RestReply): SaleExport.Outcome {
    return this.decoded(reply, { rows: reply.body as SalesExport });
  }

  override encode(outcome: SaleExport.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.rows };
  }
}

export namespace SaleExport {
  export interface Outcome extends RestOutcome {
    /** As linhas (até o teto), quantas a consulta tem e a soma das pagas. */
    rows: SalesExport;
  }

  export const Errors = { Invalid: SaleErrors.Invalid } as const;
}
