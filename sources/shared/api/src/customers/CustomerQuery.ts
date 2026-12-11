/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /customers` — página de tutores, com busca (nome, CPF, e-mail, telefone), situação e unidade.
 *
 *   const { page } = await new CustomerQuery().search('silva').size(25).sort([{ field: 'name', desc: false }]).run(session);
 */
import { RestAction } from '../rest_action';
import { type Page, type PageSize, type RestOutcome, type RestReply, type RestResponse, type RestRoute, type SortTerm } from '../rest_types';
import { RestErrors } from '../rest_error';
import type { CustomerRow, CustomerSituation } from './customer_types';
import { sortQuery } from './sort_query';

/** Página de tutores. */
export class CustomerQuery extends RestAction<CustomerQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers',
  };

  /** Busca: todas as palavras no nome, CPF, e-mail ou telefones. */
  search(search: string | undefined): this {
    this.queryParams['q'] = search;
    return this;
  }

  /** Só os da situação. */
  situation(situation: CustomerSituation | undefined): this {
    this.queryParams['situation'] = situation;
    return this;
  }

  /** Só os da unidade. */
  unit(unit: number | undefined): this {
    this.queryParams['unit'] = unit;
    return this;
  }

  /** Página a partir de 0 (acima da última, a última). */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }

  /** Linhas por página (25, 50 ou 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }

  /** Ordenação (campos da lista); vazia, a padrão. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = sortQuery(terms);
    return this;
  }

  protected override decode(reply: RestReply): CustomerQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<CustomerRow> });
  }

  override encode(outcome: CustomerQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
}

export namespace CustomerQuery {
  export interface Outcome extends RestOutcome {
    /** A página. */
    page: Page<CustomerRow>;
  }

  export const Errors = {
    BadRequest: RestErrors.BadRequest,
  } as const;
}
