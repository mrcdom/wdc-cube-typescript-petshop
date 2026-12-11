/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id/pedigree` — the pet, its ancestors (3 generations) and its offspring.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { PetErrors, type Pedigree } from './pet_types';

/** The pet's pedigree. */
export class PedigreeGet extends RestAction<PedigreeGet.Outcome, PedigreeGet> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id/pedigree',
  };
  static override readonly reply: Reply<PedigreeGet.Outcome> = Reply.body('pedigree');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
}

export namespace PedigreeGet {
  export interface Outcome extends RestOutcome {
    /** The pedigree. */
    pedigree: Pedigree;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
