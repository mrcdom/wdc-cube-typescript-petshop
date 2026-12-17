/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import { WordsCriterion } from '../words_criterion';
import type { Supplier } from './supplier';

export class SupplierCriteria extends PetshopCriteria<Supplier> {
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #name = this.text('name');
  readonly #cnpj = this.text('cnpj');
  readonly #search = this.own(new WordsCriterion<this>(this, 'search'));
  /**
   * Every word appears in the name, the CNPJ or a contact's name, accent- and case-insensitive (`words(text)`).
   */
  search() {
    return this.#search;
  }
  supplierId() {
    return this.#supplierId;
  }
  name() {
    return this.#name;
  }
  cnpj() {
    return this.#cnpj;
  }
}
