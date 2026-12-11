/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cep/:cep` — the address of a CEP (8 digits) and the city's unit; outside the known ranges, 404.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CustomerErrors, type CepAddress } from './customer_types';

/** The address of a CEP. */
export class CepGet extends RestAction<CepGet.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/cep/:cep',
  };

  /** The CEP (8 digits). */
  cep(cep: string): this {
    this.pathParams['cep'] = cep;
    return this;
  }

  protected override decode(reply: RestReply): CepGet.Outcome {
    return this.decoded(reply, { address: reply.body as CepAddress });
  }

  override encode(outcome: CepGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.address };
  }
}

export namespace CepGet {
  export interface Outcome extends RestOutcome {
    /** The address. */
    address: CepAddress;
  }

  export const Errors = {
    NotFound: CustomerErrors.CepNotFound,
  } as const;
}
