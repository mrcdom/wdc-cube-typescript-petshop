/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /pets/:id/fotos` — envia fotos do pet (`multipart/form-data`, campo `file`; PNG, JPEG, GIF ou WebP). A primeira vira a principal se não houver. 201 com os arquivos e o pet.
 *
 *   const { files, pet } = await new PetPhotoCreate().id(12).file(blob, 'rex.jpg').run(session);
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
import { PetErrors, type PetRow } from "./pet_types";
import { FileErrors, type UploadedFile } from "../files/file_types";

/** Envia fotos do pet. */
export class PetPhotoCreate extends RestAction<PetPhotoCreate.Outcome> {
  static override readonly route: RestRoute = {
    method: "POST",
    path: "/pets/:id/fotos",
  };
  static override readonly profiles: RestProfiles = [
    "gerente",
    "recepcao",
    "veterinario",
    "banho_tosa",
  ] satisfies Profile[];

  /** O pet. */
  id(id: number): this {
    this.pathParams["id"] = id;
    return this;
  }

  /** Uma foto (pode chamar mais de uma vez). */
  file(content: Blob, fileName: string): this {
    return this.fileField("file", content, fileName);
  }

  /** O formulário inteiro (substitui o corpo; o servidor passa o que recebeu por aqui). */
  form(form: FormData): this {
    this.body = form;
    return this;
  }

  protected override decode(reply: RestReply): PetPhotoCreate.Outcome {
    const { files, pet } = reply.body as { files: UploadedFile[]; pet: PetRow };
    return this.decoded(reply, { files, pet });
  }

  override encode(outcome: PetPhotoCreate.Outcome): RestResponse {
    return {
      status: outcome.status,
      body: { files: outcome.files, pet: outcome.pet },
    };
  }
}

export namespace PetPhotoCreate {
  export interface Outcome extends RestOutcome {
    /** Os arquivos guardados. */
    files: UploadedFile[];
    /** O pet como ficou (com as fotos novas). */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    NotMultipart: FileErrors.NotMultipart,
    NoFile: FileErrors.NoFile,
    BadType: FileErrors.BadType,
    TooLarge: FileErrors.TooLarge,
  } as const;
}
