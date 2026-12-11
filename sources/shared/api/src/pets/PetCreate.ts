/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /pets` — registers a pet. 201 with the pet row.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type PetFields, type PetRow } from './pet_types';

/** Registers a pet. */
export class PetCreate extends RestAction<PetCreate.Outcome, PetCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/pets' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];
  static override readonly reply: Reply<PetCreate.Outcome> = Reply.body('pet');

  // prettier-ignore
  /** The fields. */
  @body(object) fields!: PetCreate.Fields;
}

export namespace PetCreate {
  /** The request body. */
  export type Fields = PetFields;

  export interface Outcome extends RestOutcome {
    /** The created pet. */
    pet: PetRow;
  }

  export const Errors = {
    Invalid: PetErrors.Invalid,
  } as const;
}
