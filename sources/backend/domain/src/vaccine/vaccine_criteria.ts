/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { Vaccine } from './vaccine';

/** The provisioned orderings (`withOrderBy`); each breaks ties by the key. */
export const VaccineOrderBy = {
  /** Most recent application date first (the pet's record). */
  MOST_RECENT_FIRST: 'MOST_RECENT_FIRST',
} as const;

export class VaccineCriteria extends PetshopCriteria<Vaccine> {
  readonly #vaccineId = this.comparable<number>('vaccineId');
  readonly #petId = this.comparable<number>('petId');
  readonly #date = this.comparable<string>('date');
  readonly #next = this.comparable<string>('next');
  vaccineId() {
    return this.#vaccineId;
  }
  petId() {
    return this.#petId;
  }
  date() {
    return this.#date;
  }
  next() {
    return this.#next;
  }
}
