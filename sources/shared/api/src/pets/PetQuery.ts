/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets` — a page of pets, with search (name, customer, breed, species), species, size and customer.
 *
 *   const { page } = await new PetQuery({ species: 'cat', size: 25, sort: [{ field: 'name', desc: false }] }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text, id, choice, page, size, sort } from '../codecs/index';
import { PAGE_SIZES, type Page, type PageSize, type RestOutcome, type RestRoute, type SortTerm } from '../rest_types';
import { RestErrors } from '../rest_error';
import { PET_SORT_FIELDS, SIZES, type AnimalSize, type PetRow } from './pet_types';

/** A page of pets. */
export class PetQuery extends RestAction<PetQuery.Outcome, PetQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/pets' };
  static override readonly reply: Reply<PetQuery.Outcome> = Reply.body('page');

  // prettier-ignore
  /** Search: all the words in the name, customer, breed or species. */
  @query('q', text)                     search?: string;
  // prettier-ignore
  /** Only those of the species. */
  @query('species', text)               species?: string;
  // prettier-ignore
  /** Only those of the animal size (`size` is the page size). */
  @query('animalSize', choice(SIZES))   animalSize?: AnimalSize;
  // prettier-ignore
  /** Only the customer's. */
  @query('customer', id)                customer?: number;
  // prettier-ignore
  /** Page, starting at 0 (beyond the last, the last). */
  @query('page', page)                  page?: number;
  // prettier-ignore
  /** Rows per page (25, 50 or 100). */
  @query('size', size(PAGE_SIZES))      size?: PageSize;
  // prettier-ignore
  /** Sorting (list fields); empty, by name. */
  @query('sort', sort(PET_SORT_FIELDS)) sort: readonly SortTerm[] = [];
}

export namespace PetQuery {
  export interface Outcome extends RestOutcome {
    /** The page. */
    page: Page<PetRow>;
  }

  export const Errors = {
    BadRequest: RestErrors.BadRequest,
  } as const;
}
