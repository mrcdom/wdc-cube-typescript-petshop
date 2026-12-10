/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /especies` — as espécies, com as contagens de raças e de pets.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import type { SpeciesRow } from "./pet_types";

/** As espécies. */
export class SpeciesQuery extends RestAction<SpeciesQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/especies",
  };

  protected override decode(reply: RestReply): SpeciesQuery.Outcome {
    return this.decoded(reply, { species: reply.body as SpeciesRow[] });
  }

  override encode(outcome: SpeciesQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.species };
  }
}

export namespace SpeciesQuery {
  export interface Outcome extends RestOutcome {
    /** As espécies. */
    species: SpeciesRow[];
  }
}
