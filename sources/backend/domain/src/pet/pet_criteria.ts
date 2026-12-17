/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import { WordsCriterion } from '../words_criterion';
import type { Pet } from './pet';

export class PetCriteria extends PetshopCriteria<Pet> {
  readonly #petId = this.comparable<number>('petId');
  readonly #customerId = this.comparable<number>('customerId');
  readonly #speciesId = this.comparable<string>('speciesId');
  readonly #breedId = this.comparable<number>('breedId');
  readonly #name = this.text('name');
  readonly #size = this.comparable<string>('size');
  readonly #fatherId = this.comparable<number>('fatherId');
  readonly #motherId = this.comparable<number>('motherId');
  readonly #search = this.own(new WordsCriterion<this>(this, 'search'));
  /**
   * Every word appears in the name, the customer's name, the breed's or the species' name (in the request's
   * language), accent- and case-insensitive (`words(text)`).
   */
  search() {
    return this.#search;
  }
  petId() {
    return this.#petId;
  }
  customerId() {
    return this.#customerId;
  }
  speciesId() {
    return this.#speciesId;
  }
  breedId() {
    return this.#breedId;
  }
  name() {
    return this.#name;
  }
  size() {
    return this.#size;
  }
  fatherId() {
    return this.#fatherId;
  }
  motherId() {
    return this.#motherId;
  }
}
