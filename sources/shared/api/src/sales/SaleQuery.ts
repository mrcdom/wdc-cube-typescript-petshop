/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /vendas` — uma página das vendas da consulta, com a soma das pagas (antes da busca).
 *
 *   const { page } = await new SaleQuery().unit(1).period('30d').page(0, 25).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { SaleErrors, type PaymentMethod, type SalePeriod, type SaleStatus, type SalesPage } from './sale_types';

/** Uma página das vendas da consulta, com a soma das pagas. */
export class SaleQuery extends RestAction<SaleQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/vendas' };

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

  /** Página (a partir de 0) e linhas por página (25, 50, 100). */
  page(page: number, size: number): this {
    this.queryParams['page'] = page;
    this.queryParams['size'] = size;
    return this;
  }

  protected override decode(reply: RestReply): SaleQuery.Outcome {
    return this.decoded(reply, { page: reply.body as SalesPage });
  }

  override encode(outcome: SaleQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
}

export namespace SaleQuery {
  export interface Outcome extends RestOutcome {
    /** A página, com `sum`. */
    page: SalesPage;
  }

  export const Errors = { Invalid: SaleErrors.Invalid } as const;
}
