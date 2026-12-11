/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class SpeciesCriteria extends PetshopCriteria {
  readonly #speciesId = this.comparable<string>('speciesId');
  readonly #name = this.text('name');
  speciesId() {
    return this.#speciesId;
  }
  name() {
    return this.#name;
  }
}
