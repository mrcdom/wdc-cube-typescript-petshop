/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /pets/:id` — deletes a pet without visits (vaccines and medical notes go along; the offspring lose their father or mother). 204.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors } from './pet_types';

/** Deletes a pet. */
export class PetDelete extends RestAction<PetDelete.Outcome, PetDelete> {
  static override readonly route: RestRoute = {
    method: 'DELETE',
    path: '/pets/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist'] satisfies Profile[];
  static override readonly reply: Reply<PetDelete.Outcome> = Reply.empty();

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
}

export namespace PetDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: PetErrors.NotFound,
    InUse: PetErrors.InUse,
  } as const;
}
