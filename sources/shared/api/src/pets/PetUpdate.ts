/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id` — changes a pet (absent fields stay as they are).
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type PetFields, type PetRow } from './pet_types';

/** Changes a pet. */
export class PetUpdate extends RestAction<PetUpdate.Outcome, PetUpdate> {
  static override readonly route: RestRoute = {
    method: 'PUT',
    path: '/pets/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];
  static override readonly reply: Reply<PetUpdate.Outcome> = Reply.body('pet');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to change. */
  @body(object)   fields!: PetUpdate.Fields;
}

export namespace PetUpdate {
  /** The request body. */
  export type Fields = Partial<PetFields>;

  export interface Outcome extends RestOutcome {
    /** The pet as it now stands. */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    Invalid: PetErrors.Invalid,
  } as const;
}
