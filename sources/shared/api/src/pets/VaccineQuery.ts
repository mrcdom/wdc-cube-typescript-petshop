/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/vaccines` — the pet's vaccines, most recent first.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { PetErrors, type Vaccine } from './pet_types';

/** The pet's vaccines. */
export class VaccineQuery extends RestAction<VaccineQuery.Outcome, VaccineQuery> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id/vaccines',
  };
  static override readonly reply: Reply<VaccineQuery.Outcome> = Reply.body('vaccines');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
}

export namespace VaccineQuery {
  export interface Outcome extends RestOutcome {
    /** The vaccines. */
    vaccines: Vaccine[];
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
