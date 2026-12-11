/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets` — a page of pets, with search (name, customer, breed, species), species, size and customer.
 *
 *   const { page } = await new PetQuery().species('cat').size(25).sort([{ field: 'name', desc: false }]).run(session);
 */
import { RestAction } from '../rest_action';
import { type Page, type PageSize, type RestOutcome, type RestReply, type RestResponse, type RestRoute, type SortTerm } from '../rest_types';
import { RestErrors } from '../rest_error';
import type { AnimalSize, PetRow } from './pet_types';
import { sortQuery } from '../customers/sort_query';

/** A page of pets. */
export class PetQuery extends RestAction<PetQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/pets' };

  /** Search: all the words in the name, customer, breed or species. */
  search(search: string | undefined): this {
    this.queryParams['q'] = search;
    return this;
  }

  /** Only those of the species. */
  species(species: string | undefined): this {
    this.queryParams['species'] = species;
    return this;
  }

  /** Only those of the animal size (`animalSize`; `size` is the page size). */
  animalSize(animalSize: AnimalSize | undefined): this {
    this.queryParams['animalSize'] = animalSize;
    return this;
  }

  /** Only the customer's. */
  customer(customer: number | undefined): this {
    this.queryParams['customer'] = customer;
    return this;
  }

  /** Page starting at 0 (beyond the last, the last). */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }

  /** Rows per page (25, 50 or 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }

  /** Sorting (list fields); empty, the default. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = sortQuery(terms);
    return this;
  }

  protected override decode(reply: RestReply): PetQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<PetRow> });
  }

  override encode(outcome: PetQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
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
