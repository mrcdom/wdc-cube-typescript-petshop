/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /sales/:id/receipt` — o recibo da venda, em HTML (documento inteiro), no idioma da sessão. Arquivo que
 * desce: no cliente, um `RestFile` (`(await action.run(session)).receipt.content.text()`); no servidor, o Resource
 * entrega um `RestBinary` (ver `SaleReceiptGetResource`).
 */
import { RestAction } from '../rest_action';
import type { RestAccept, RestFile, RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SaleErrors } from './sale_types';

/** O recibo de uma venda. */
export class SaleReceiptGet extends RestAction<SaleReceiptGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales/:id/receipt' };
  static override readonly accept: RestAccept = 'binary';

  /** A venda. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): SaleReceiptGet.Outcome {
    return this.decoded(reply, { receipt: reply.body as RestFile });
  }

  /** No servidor, o Resource sobrescreve (o corpo é o `RestBinary` que ele montou). */
  override encode(outcome: SaleReceiptGet.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace SaleReceiptGet {
  export interface Outcome extends RestOutcome {
    /** O recibo (`text/html`). */
    receipt: RestFile;
  }

  export const Errors = { NotFound: SaleErrors.NotFound } as const;
}
