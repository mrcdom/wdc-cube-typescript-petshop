/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/:id` — a pet (the row, with customer, species, breed and photo).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { PetErrors, type PetRow } from './pet_types';

/** A pet. */
export class PetGet extends RestAction<PetGet.Outcome, PetGet> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/pets/:id',
  };
  static override readonly reply: Reply<PetGet.Outcome> = Reply.body('pet');

  // prettier-ignore
  /** The pet. */
  @path('id', id) id!: number;
}

export namespace PetGet {
  export interface Outcome extends RestOutcome {
    /** The pet. */
    pet: PetRow;
  }

  export const Errors = {
    NotFound: PetErrors.NotFound,
  } as const;
}
