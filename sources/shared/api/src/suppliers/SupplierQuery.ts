/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers` — a page of suppliers (search in the name, CNPJ and contacts), with the count of products and
 * of open orders.
 */
import { RestAction } from '../rest_action';
import type { Page, PageSize, RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { type SupplierRow } from './supplier_types';

/** A page of suppliers. */
export class SupplierQuery extends RestAction<SupplierQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers' };

  /** Search (accent- and case-insensitive). */
  search(search: string | undefined): this {
    this.queryParams['q'] = search || undefined;
    return this;
  }

  /** Page, starting at 0. */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }
  /** Rows per page (25, 50 or 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }
  /** Order (`id`, `name`, `cnpj`, `leadDays`, `productCount`, `openOrders`); empty = the default. */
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
