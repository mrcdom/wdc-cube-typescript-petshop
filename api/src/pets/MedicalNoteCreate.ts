/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /pets/:id/prontuario` — escreve no prontuário (só veterinário ou gerente; o HTML é sanitizado). 201 com a anotação.
 */
import { RestAction } from "../rest_action";
import type {
  RestOutcome,
  RestReply,
  RestResponse,
  RestRoute,
} from "../rest_types";
import { PetErrors, type MedicalNoteRow } from "./pet_types";

/** Escreve no prontuário. */
export class MedicalNoteCreate extends RestAction<MedicalNoteCreate.Outcome> {
  static override readonly route: RestRoute = {
    method: "POST",
    path: "/pets/:id/prontuario",
  };

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  /** Os campos (substitui o corpo). */
  fields(fields: MedicalNoteCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** A anotação (HTML). */
  html(html: string): this {
    return this.bodyField("html", html);
  }

  /** Os anexos (ids de `/arquivos`). */
  attachmentIds(ids: readonly number[]): this {
    return this.bodyField("attachmentIds", [...ids]);
  }

  protected override decode(reply: RestReply): MedicalNoteCreate.Outcome {
    return this.decoded(reply, { note: reply.body as MedicalNoteRow });
  }

  override encode(outcome: MedicalNoteCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.note };
  }
}

export namespace MedicalNoteCreate {
  /** O corpo do pedido. */
  export type Fields = { html: string; attachmentIds?: number[] };

  export interface Outcome extends RestOutcome {
    /** A anotação criada. */
    note: MedicalNoteRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    VetOnly: PetErrors.RecordVetOnly,
    Invalid: PetErrors.Invalid,
  } as const;
}
