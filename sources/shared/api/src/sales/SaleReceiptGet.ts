/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id/receipt` — the sale's receipt, in HTML (a whole document), in the session's language. A file that
 * comes down: on the client, a `RestFile` (`(await action.run(session)).receipt.content.text()`); on the server, the implementation
 * delivers a `RestBinary` (see `SaleReceiptGetResource`).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { id } from '../codecs/index';
import type { RestAccept, RestFile, RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SaleErrors } from './sale_types';

/** A sale's receipt. */
export class SaleReceiptGet extends RestAction<SaleReceiptGet.Outcome, SaleReceiptGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales/:id/receipt' };
  static override readonly accept: RestAccept = 'binary';

  /** The sale. */
  @path('id', id) id!: number;

  protected override decode(reply: RestReply): SaleReceiptGet.Outcome {
    return this.decoded(reply, { receipt: reply.body as RestFile });
  }

  /** On the server, the implementation's `encode` takes its place (the body is the `RestBinary` it built). */
  override encode(outcome: SaleReceiptGet.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace SaleReceiptGet {
  export interface Outcome extends RestOutcome {
    /** The receipt (`text/html`). */
    receipt: RestFile;
  }

  export const Errors = { NotFound: SaleErrors.NotFound } as const;
}
