/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /pets/:id/vacinas` — troca a lista de vacinas do pet (as sem id são novas; as que faltam, excluídas). Devolve a lista gravada.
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
import { PetErrors, type Vaccine, type VaccineFields } from "./pet_types";

/** Troca as vacinas do pet. */
export class VaccineReplace extends RestAction<VaccineReplace.Outcome> {
  static override readonly route: RestRoute = {
    method: "PUT",
    path: "/pets/:id/vacinas",
  };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
    "veterinario",
  ] satisfies Profile[];

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  /** A lista inteira (substitui o corpo). */
  vaccines(list: VaccineReplace.Fields): this {
    this.body = list;
    return this;
  }

  protected override decode(reply: RestReply): VaccineReplace.Outcome {
    return this.decoded(reply, { vaccines: reply.body as Vaccine[] });
  }

  override encode(outcome: VaccineReplace.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.vaccines };
  }
}

export namespace VaccineReplace {
  /** O corpo do pedido. */
  export type Fields = VaccineFields[];

  export interface Outcome extends RestOutcome {
    /** As vacinas como ficaram, mais recentes primeiro. */
    vaccines: Vaccine[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    Invalid: PetErrors.Invalid,
  } as const;
}
