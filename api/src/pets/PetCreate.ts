/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /pets` — cadastra um pet. 201 com a linha do pet.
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

/** Cadastra um pet. */
export class PetCreate extends RestAction<PetCreate.Outcome> {
  static override readonly route: RestRoute = { method: "POST", path: "/pets" };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
    "veterinario",
  ] satisfies Profile[];

  /** Os campos (substitui o corpo). */
  fields(fields: PetCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): PetCreate.Outcome {
    return this.decoded(reply, { pet: reply.body as PetRow });
  }

  override encode(outcome: PetCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.pet };
  }
}

export namespace PetCreate {
  /** O corpo do pedido. */
  export type Fields = PetFields;

  export interface Outcome extends RestOutcome {
    /** O pet criado. */
    pet: PetRow;
  }

  export const Errors = {
    Invalid: PetErrors.Invalid,
  } as const;
}
