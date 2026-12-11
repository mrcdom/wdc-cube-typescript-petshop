/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class VaccineCriteria extends PetshopCriteria {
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
