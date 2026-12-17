/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id/receipt` — the sale's receipt, in HTML (a whole document), in the session's language. A file that
 * comes down: on the client, a `RestFile` (`(await action.run(session)).receipt.content.text()`); on the server, the
 * Outcome carries the same `RestFile`, which `encode` delivers as the response's body.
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

  /** Server: the receipt's file as the body. */
  override encode(outcome: SaleReceiptGet.Outcome): RestResponse {
    const { content, contentType } = outcome.receipt;
    return { status: outcome.status, body: { bytes: content, contentType } };
  }
}

export namespace SaleReceiptGet {
  export interface Outcome extends RestOutcome {
    /** The receipt (`text/html`). */
    receipt: RestFile;
  }

  export const Errors = { NotFound: SaleErrors.NotFound } as const;
}
