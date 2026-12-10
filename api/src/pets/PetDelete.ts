/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /pets/:id` — exclui um pet sem atendimentos (vacinas e prontuário vão junto; os filhos perdem o pai ou a mãe). 204.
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
import { PetErrors } from "./pet_types";

/** Exclui um pet. */
export class PetDelete extends RestAction<PetDelete.Outcome> {
  static override readonly route: RestRoute = {
    method: "DELETE",
    path: "/pets/:id",
  };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
  ] satisfies Profile[];

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): PetDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: PetDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace PetDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: PetErrors.NotFound,
    InUse: PetErrors.InUse,
  } as const;
}
