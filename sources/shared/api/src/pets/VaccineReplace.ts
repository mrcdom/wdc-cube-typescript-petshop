/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id/vaccines` — replaces the pet's vaccine list (those without id are new; the missing ones, deleted). Returns the saved list.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, array } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type Vaccine, type VaccineFields } from './pet_types';

/** Replaces the pet's vaccines. */
export class VaccineReplace extends RestAction<VaccineReplace.Outcome, VaccineReplace> {
  static override readonly route: RestRoute = {
    method: 'PUT',
    path: '/pets/:id/vaccines',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];
  static override readonly reply: Reply<VaccineReplace.Outcome> = Reply.body('vaccines');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The whole list. */
  @body(array)    vaccines!: VaccineReplace.Fields;
}

export namespace VaccineReplace {
  /** The request body. */
  export type Fields = VaccineFields[];

  export interface Outcome extends RestOutcome {
    /** The vaccines as they now stand, most recent first. */
    vaccines: Vaccine[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
    Invalid: PetErrors.Invalid,
  } as const;
}
