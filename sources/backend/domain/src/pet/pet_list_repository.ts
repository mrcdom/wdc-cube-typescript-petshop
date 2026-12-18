/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Counted } from 'wdc-persistence-domain';
import type { CountEachRepository } from '../count_each';
import type { Pet } from './pet';
import type { PetCriteria } from './pet_criteria';
import type { PetPanelCount } from './pet_panel';

/**
 * The pets as the list reads them (`PetshopRepo.petList`: the list and its panel): the reads of `PetRepository` the
 * list makes, with the same criteria (`PetCriteria`: the customer, the species, the breed, the size, the search words,
 * the keys) and the same answers. Answered by the search index when the backend has a search side, by the SQL
 * repository otherwise.
 *
 * The projection holds what the list searches and orders by: `id`, `name`, `size`, `sex`, `birth`, the customer's
 * `id` and `name`, the species' and the breed's `id` and `name` (in the request's language); the rest of the row is
 * read by key.
 *
 * The order (`PET_LIST_ORDER_FIELDS` terms): each repository says which terms it orders by (`orders`); the SQL one
 * none (the list orders in the service), the index every term.
 *
 * The panel's counts that share one criteria (`panelOf`): over the index in one search, over SQL each apart.
 */
export interface PetListRepository extends CountEachRepository<PetCriteria> {
  count(criteria: PetCriteria): Promise<number>;
  fetch(criteria: PetCriteria, offset?: number, limit?: number): Promise<Pet[]>;
  /** The slice and the total of the criteria in one read. */
  fetchAndCount(criteria: PetCriteria, offset?: number, limit?: number): Promise<Counted<Pet>>;
  /** Whether the repository orders by these terms (`orderBy` of `PET_LIST_ORDER_FIELDS`). */
  orders(orderBy: string): boolean;
  /**
   * The count of each case of each of `counts` under one criteria, the answers of `countEach` (by each one's group),
   * read together where the backend can: the index groups the criteria's documents by every group in one search; SQL
   * counts each case.
   */
  panelOf<N extends string>(criteria: PetCriteria, counts: { readonly [P in N]: PetPanelCount }): Promise<Record<N, Record<string, number>>>;
}
