/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tutores/:id` — um tutor (a linha, com a contagem de pets e a situação).
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { CustomerErrors, type CustomerRow } from "./customer_types";

/** Um tutor. */
export class CustomerGet extends RestAction<CustomerGet.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/tutores/:id",
  };

  /** O tutor. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerGet.Outcome {
    return this.decoded(reply, { customer: reply.body as CustomerRow });
  }

  override encode(outcome: CustomerGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.customer };
  }
}

export namespace CustomerGet {
  export interface Outcome extends RestOutcome {
    /** O tutor. */
    customer: CustomerRow;
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
  } as const;
}
