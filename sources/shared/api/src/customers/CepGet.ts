/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /cep/:cep` — o endereço de um CEP (8 dígitos) e a unidade da cidade; fora das faixas conhecidas, 404.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { CustomerErrors, type CepAddress } from "./customer_types";

/** O endereço de um CEP. */
export class CepGet extends RestAction<CepGet.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/cep/:cep",
  };

  /** O CEP (8 dígitos). */
  cep(cep: string): this {
    this.pathParams["cep"] = cep;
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
    /** O endereço. */
    address: CepAddress;
  }

  export const Errors = {
    NotFound: CustomerErrors.CepNotFound,
  } as const;
}
