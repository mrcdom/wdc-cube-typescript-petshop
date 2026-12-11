/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /files` — uploads one or more files (`multipart/form-data`, field `file`). 201 with the records.
 *
 *   const { files: [file] } = await new FileCreate({ files: [{ content: blob, name: 'exam.pdf' }] }).run(session);
 */
import { RestAction } from '../rest_action';
import { part } from '../rest_fields';
import { Reply } from '../rest_reply';
import { files } from '../codecs/index';
import type { Upload } from '../rest_codec';
import type { RestOutcome, RestRoute } from '../rest_types';
import { FileErrors, type UploadedFile } from './file_types';

/** Uploads files. */
export class FileCreate extends RestAction<FileCreate.Outcome, FileCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/files' };
  static override readonly reply: Reply<FileCreate.Outcome> = Reply.body('files');

  // prettier-ignore
  /** The files (`multipart/form-data`, field `file`). */
  @part('file', files) files: readonly Upload[] = [];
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
