/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id` — a sale, with the items.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SaleErrors, type SaleDetail } from './sale_types';

/** A sale, with the items. */
export class SaleGet extends RestAction<SaleGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales/:id' };

  /** The sale. */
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
    /** The sale, with the items. */
    sale: SaleDetail;
  }

  export const Errors = { NotFound: SaleErrors.NotFound } as const;
}
