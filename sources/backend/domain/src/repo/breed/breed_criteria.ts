/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class BreedCriteria extends PetshopCriteria {
  readonly #breedId = this.comparable<number>('breedId');
  readonly #speciesId = this.comparable<string>('speciesId');
  readonly #group = this.text('group');
  readonly #name = this.text('name');
  breedId() {
    return this.#breedId;
  }
  speciesId() {
    return this.#speciesId;
  }
  group() {
    return this.#group;
  }
  name() {
    return this.#name;
  }
}
