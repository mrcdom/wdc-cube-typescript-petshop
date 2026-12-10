/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /tutores/:id` — altera um tutor (os campos ausentes ficam como estão).
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestProfiles,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import type { Profile } from "../session/session_types";
import {
  CustomerErrors,
  type CustomerFields,
  type CustomerRow,
} from "./customer_types";

/** Altera um tutor. */
export class CustomerUpdate extends RestAction<CustomerUpdate.Outcome> {
  static override readonly route: RestRoute = {
    method: "PUT",
    path: "/tutores/:id",
  };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
    "caixa",
  ] satisfies Profile[];

  /** O tutor. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  /** Os campos a alterar (substitui o corpo). */
  fields(fields: CustomerUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CustomerUpdate.Outcome {
    return this.decoded(reply, { customer: reply.body as CustomerRow });
  }

  override encode(outcome: CustomerUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.customer };
  }
}

export namespace CustomerUpdate {
  /** O corpo do pedido. */
  export type Fields = Partial<CustomerFields>;

  export interface Outcome extends RestOutcome {
    /** O tutor como ficou. */
    customer: CustomerRow;
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
    Invalid: CustomerErrors.Invalid,
    CpfTaken: CustomerErrors.CpfTaken,
  } as const;
}
