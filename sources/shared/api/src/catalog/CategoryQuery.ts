/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /categories` — as categorias, com a contagem de produtos (dela e das descendentes).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type CategoryRow } from './catalog_types';

/** As categorias. */
export class CategoryQuery extends RestAction<CategoryQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/categories' };

  protected override decode(reply: RestReply): CategoryQuery.Outcome {
    return this.decoded(reply, { categories: reply.body as CategoryRow[] });
  }

  override encode(outcome: CategoryQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.categories };
  }
}

export namespace CategoryQuery {
  export interface Outcome extends RestOutcome {
    categories: CategoryRow[];
  }
}
