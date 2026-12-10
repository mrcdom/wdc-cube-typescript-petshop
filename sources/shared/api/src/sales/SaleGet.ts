/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /vendas/:id` — uma venda, com os itens.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SaleErrors, type SaleDetail } from './sale_types';

/** Uma venda, com os itens. */
export class SaleGet extends RestAction<SaleGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/vendas/:id' };

  /** A venda. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): SaleGet.Outcome {
    return this.decoded(reply, { sale: reply.body as SaleDetail });
  }

  override encode(outcome: SaleGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.sale };
  }
}

export namespace SaleGet {
  export interface Outcome extends RestOutcome {
    /** A venda, com os itens. */
    sale: SaleDetail;
  }

  export const Errors = { NotFound: SaleErrors.NotFound } as const;
}
