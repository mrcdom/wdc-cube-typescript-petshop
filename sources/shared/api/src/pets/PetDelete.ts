/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /pets/:id` — deletes a pet without visits (vaccines and medical notes go along; the offspring lose their father or mother). 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { PetErrors } from './pet_types';

/** Deletes a pet. */
export class PetDelete extends RestAction<PetDelete.Outcome> {
  static override readonly route: RestRoute = {
    method: 'DELETE',
    path: '/pets/:id',
  };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist'] satisfies Profile[];

  /** The pet. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): PetDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: PetDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace PetDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: PetErrors.NotFound,
    InUse: PetErrors.InUse,
  } as const;
}
