/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/photos` — uploads photos of the pet (`multipart/form-data`, field `file`; PNG, JPEG, GIF or WebP). The first becomes the main one if there is none. 201 with the files and the pet.
 *
 *   const { files, pet } = await new PetPhotoCreate({ id: 12, files: [{ content: blob, name: 'rex.jpg' }] }).run(session);
 */
import { RestAction } from '../rest_action';
import { part, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, files } from '../codecs/index';
import type { Upload } from '../rest_codec';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type PetRow } from './pet_types';
import { FileErrors, type UploadedFile } from '../files/file_types';

/** Uploads photos of the pet. */
export class PetPhotoCreate extends RestAction<PetPhotoCreate.Outcome, PetPhotoCreate> {
  static override readonly route: RestRoute = {
    method: 'POST',
    path: '/pets/:id/photos',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian', 'groomer'] satisfies Profile[];
  static override readonly reply: Reply<PetPhotoCreate.Outcome> = Reply.fields('files', 'pet');

  // prettier-ignore
  /** The pet. */
  @path('id', id)      id!: number;
  // prettier-ignore
  /** The photos (`multipart/form-data`, field `file`). */
  @part('file', files) files: readonly Upload[] = [];
}

export namespace PetPhotoCreate {
  export interface Outcome extends RestOutcome {
    /** The stored files. */
    files: UploadedFile[];
    /** The pet as it now stands (with the new photos). */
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
