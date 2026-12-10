/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /pets/:id` — altera um pet (os campos ausentes ficam como estão).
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
import { PetErrors, type PetFields, type PetRow } from "./pet_types";

/** Altera um pet. */
export class PetUpdate extends RestAction<PetUpdate.Outcome> {
  static override readonly route: RestRoute = {
    method: "PUT",
    path: "/pets/:id",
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

  /** Os campos a alterar (substitui o corpo). */
  fields(fields: PetUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): PetUpdate.Outcome {
    return this.decoded(reply, { pet: reply.body as PetRow });
  }

  override encode(outcome: PetUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pet };
  }
}

export namespace PetUpdate {
  /** O corpo do pedido. */
  export type Fields = Partial<PetFields>;

  export interface Outcome extends RestOutcome {
    /** O pet como ficou. */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    Invalid: PetErrors.Invalid,
  } as const;
}
