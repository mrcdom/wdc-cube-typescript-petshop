/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets/:id/photos` — uploads photos of the pet (`multipart/form-data`, field `file`; PNG, JPEG, GIF or WebP). The first becomes the main one if there is none. 201 with the files and the pet.
 *
 *   const { files, pet } = await new PetPhotoCreate().id(12).file(blob, 'rex.jpg').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type PetRow } from './pet_types';
import { FileErrors, type UploadedFile } from '../files/file_types';

/** Uploads photos of the pet. */
export class PetPhotoCreate extends RestAction<PetPhotoCreate.Outcome> {
  static override readonly route: RestRoute = {
    method: 'POST',
    path: '/pets/:id/photos',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian', 'groomer'] satisfies Profile[];

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** One photo (may be called more than once). */
  file(content: Blob, fileName: string): this {
    return this.fileField('file', content, fileName);
  }

  /** The whole form (replaces the body; the server passes what it received through here). */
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
