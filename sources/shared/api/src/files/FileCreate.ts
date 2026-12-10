/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /arquivos` — envia um ou mais arquivos (`multipart/form-data`, campo `file`). 201 com os registros.
 *
 *   const { files: [file] } = await new FileCreate().file(blob, 'exame.pdf').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { FileErrors, type UploadedFile } from './file_types';

/** Envia arquivos. */
export class FileCreate extends RestAction<FileCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/arquivos' };

  /** Um arquivo (pode chamar mais de uma vez). */
  file(content: Blob, fileName: string): this {
    return this.fileField('file', content, fileName);
  }

  /** O formulário inteiro (substitui o corpo; o servidor passa o que recebeu por aqui). */
  form(form: FormData): this {
    this.body = form;
    return this;
  }

  protected override decode(reply: RestReply): FileCreate.Outcome {
    return this.decoded(reply, { files: reply.body as UploadedFile[] });
  }

  override encode(outcome: FileCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.files };
  }
}

export namespace FileCreate {
  export interface Outcome extends RestOutcome {
    files: UploadedFile[];
  }

  export const Errors = {
    NotMultipart: FileErrors.NotMultipart,
    NoFile: FileErrors.NoFile,
    BadType: FileErrors.BadType,
    TooLarge: FileErrors.TooLarge,
  } as const;
}
