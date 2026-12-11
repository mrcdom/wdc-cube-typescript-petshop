/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /pets/:id/vaccines` — replaces the pet's vaccine list (those without id are new; the missing ones, deleted). Returns the saved list.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors, type Vaccine, type VaccineFields } from './pet_types';

/** Replaces the pet's vaccines. */
export class VaccineReplace extends RestAction<VaccineReplace.Outcome> {
  static override readonly route: RestRoute = {
    method: 'PUT',
    path: '/pets/:id/vaccines',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The whole list (replaces the body). */
  vaccines(list: VaccineReplace.Fields): this {
    this.body = list;
    return this;
  }

  protected override decode(reply: RestReply): VaccineReplace.Outcome {
    return this.decoded(reply, { vaccines: reply.body as Vaccine[] });
  }

  override encode(outcome: VaccineReplace.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.vaccines };
  }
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
