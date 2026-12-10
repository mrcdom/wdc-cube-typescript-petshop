/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /pets/:id/vacinas` — as vacinas do pet, mais recentes primeiro.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { PetErrors, type Vaccine } from "./pet_types";

/** As vacinas do pet. */
export class VaccineQuery extends RestAction<VaccineQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/pets/:id/vacinas",
  };

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): VaccineQuery.Outcome {
    return this.decoded(reply, { vaccines: reply.body as Vaccine[] });
  }

  override encode(outcome: VaccineQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.vaccines };
  }
}

export namespace VaccineQuery {
  export interface Outcome extends RestOutcome {
    /** As vacinas. */
    vaccines: Vaccine[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
