/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /pets/:id/prontuario` — o prontuário do pet, mais recentes primeiro.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { PetErrors, type MedicalNoteRow } from "./pet_types";

/** O prontuário do pet. */
export class MedicalNoteQuery extends RestAction<MedicalNoteQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: "GET",
    path: "/pets/:id/prontuario",
  };

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  protected override decode(reply: RestReply): MedicalNoteQuery.Outcome {
    return this.decoded(reply, { notes: reply.body as MedicalNoteRow[] });
  }

  override encode(outcome: MedicalNoteQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.notes };
  }
}

export namespace MedicalNoteQuery {
  export interface Outcome extends RestOutcome {
    /** As anotações. */
    notes: MedicalNoteRow[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
