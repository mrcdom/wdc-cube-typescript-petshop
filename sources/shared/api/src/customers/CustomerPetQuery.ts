/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tutores/:id/pets` — os pets do tutor.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { CustomerErrors } from "./customer_types";
import type { PetRow } from "../pets/pet_types";

/** Os pets do tutor. */
export class CustomerPetQuery extends RestAction<CustomerPetQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/tutores/:id/pets",
  };

  /** O tutor. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerPetQuery.Outcome {
    return this.decoded(reply, { pets: reply.body as PetRow[] });
  }

  override encode(outcome: CustomerPetQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pets };
  }
}

export namespace CustomerPetQuery {
  export interface Outcome extends RestOutcome {
    /** Os pets. */
    pets: PetRow[];
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
  } as const;
}
