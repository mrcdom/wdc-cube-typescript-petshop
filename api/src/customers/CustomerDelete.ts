/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /tutores/:id` — exclui um tutor sem atendimentos nem compras (os pets, as vacinas e o prontuário vão junto). 204.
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
import { CustomerErrors } from "./customer_types";

/** Exclui um tutor. */
export class CustomerDelete extends RestAction<CustomerDelete.Outcome> {
  static override readonly route: RestRoute = {
    method: "DELETE",
    path: "/tutores/:id",
  };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
  ] satisfies Profile[];

  /** O tutor. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: CustomerDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace CustomerDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
    InUse: CustomerErrors.InUse,
  } as const;
}
