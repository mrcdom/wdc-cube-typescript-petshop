/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /files` — uploads one or more files (`multipart/form-data`, field `file`). 201 with the records.
 *
 *   const { files: [file] } = await new FileCreate().file(blob, 'exam.pdf').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { FileErrors, type UploadedFile } from './file_types';

/** Uploads files. */
export class FileCreate extends RestAction<FileCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/files' };

  /** One file (may be called more than once). */
  file(content: Blob, fileName: string): this {
    return this.fileField('file', content, fileName);
  }

  /** The whole form (replaces the body; the server passes what it received through here). */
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
