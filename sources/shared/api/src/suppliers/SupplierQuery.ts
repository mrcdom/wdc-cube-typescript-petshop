/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /fornecedores` — uma página de fornecedores (busca no nome, CNPJ e contatos), com a contagem de produtos e
 * de pedidos em aberto.
 */
import { RestAction } from '../rest_action';
import type { Page, PageSize, RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { type SupplierRow } from './supplier_types';

/** Uma página de fornecedores. */
export class SupplierQuery extends RestAction<SupplierQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/fornecedores' };

  /** Busca (sem acento e sem caixa). */
  search(search: string | undefined): this {
    this.queryParams['q'] = search || undefined;
    return this;
  }

  /** Página, a partir de 0. */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }
  /** Linhas por página (25, 50 ou 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }
  /** Ordem (`id`, `name`, `cnpj`, `leadDays`, `productCount`, `openOrders`); vazia = a padrão. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined;
    return this;
  }

  protected override decode(reply: RestReply): SupplierQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<SupplierRow> });
  }

  override encode(outcome: SupplierQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
}

export namespace SupplierQuery {
  export interface Outcome extends RestOutcome {
    page: Page<SupplierRow>;
  }
}
