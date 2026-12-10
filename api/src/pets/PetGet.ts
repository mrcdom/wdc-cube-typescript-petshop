/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /pets/:id` — um pet (a linha, com tutor, espécie, raça e foto).
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { PetErrors, type PetRow } from "./pet_types";

/** Um pet. */
export class PetGet extends RestAction<PetGet.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/pets/:id",
  };

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): PetGet.Outcome {
    return this.decoded(reply, { pet: reply.body as PetRow });
  }

  override encode(outcome: PetGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pet };
  }
}

export namespace PetGet {
  export interface Outcome extends RestOutcome {
    /** O pet. */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
