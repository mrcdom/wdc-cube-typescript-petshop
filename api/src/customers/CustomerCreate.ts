/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /tutores` — cadastra um tutor (CPF válido e único, ao menos um telefone). 201 com a linha do tutor.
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

/** Cadastra um tutor. */
export class CustomerCreate extends RestAction<CustomerCreate.Outcome> {
  static override readonly route: RestRoute = {
    method: "POST",
    path: "/tutores",
  };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
    "caixa",
  ] satisfies Profile[];

  /** Os campos (substitui o corpo). */
  fields(fields: CustomerCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CustomerCreate.Outcome {
    return this.decoded(reply, { customer: reply.body as CustomerRow });
  }

  override encode(outcome: CustomerCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.customer };
  }
}

export namespace CustomerCreate {
  /** O corpo do pedido. */
  export type Fields = CustomerFields;

  export interface Outcome extends RestOutcome {
    /** O tutor criado. */
    customer: CustomerRow;
  }

  export const Errors = {
    Invalid: CustomerErrors.Invalid,
    CpfTaken: CustomerErrors.CpfTaken,
  } as const;
}
