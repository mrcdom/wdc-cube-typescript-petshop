/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /pets/:id/genealogia` — o pet, os ascendentes (3 gerações) e os filhos.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { PetErrors, type Pedigree } from "./pet_types";

/** A genealogia do pet. */
export class PedigreeGet extends RestAction<PedigreeGet.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/pets/:id/genealogia",
  };

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): PedigreeGet.Outcome {
    return this.decoded(reply, { pedigree: reply.body as Pedigree });
  }

  override encode(outcome: PedigreeGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pedigree };
  }
}

export namespace PedigreeGet {
  export interface Outcome extends RestOutcome {
    /** A genealogia. */
    pedigree: Pedigree;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
