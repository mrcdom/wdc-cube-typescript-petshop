/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tutores/:id/historico` — atendimentos e compras do tutor (até 100 de cada, mais recentes primeiro).
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { CustomerErrors, type CustomerHistory } from "./customer_types";

/** O histórico do tutor. */
export class CustomerHistoryGet extends RestAction<CustomerHistoryGet.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/tutores/:id/historico",
  };

  /** O tutor. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerHistoryGet.Outcome {
    return this.decoded(reply, { history: reply.body as CustomerHistory });
  }

  override encode(outcome: CustomerHistoryGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.history };
  }
}

export namespace CustomerHistoryGet {
  export interface Outcome extends RestOutcome {
    /** Atendimentos e compras. */
    history: CustomerHistory;
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
  } as const;
}
