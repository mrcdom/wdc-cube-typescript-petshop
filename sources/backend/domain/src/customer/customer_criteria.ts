/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import { WordsCriterion } from '../words_criterion';
import type { Customer } from './customer';
import { SituationCriterion } from './customer_situation_criterion';

export class CustomerCriteria extends PetshopCriteria<Customer> {
  /** Reference day (`YYYY-MM-DD`) of the situation, for the `situation` criterion and ordering. */
  situationDay?: string | undefined;
  readonly #customerId = this.comparable<number>('customerId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #cpf = this.text('cpf');
  readonly #name = this.text('name');
  readonly #email = this.text('email');
  readonly #referredBy = this.comparable<number>('referredBy');
  readonly #createdAt = this.comparable<string>('createdAt');
  readonly #balance = this.comparable<number>('balance');
  readonly #marketing = this.comparable<boolean>('marketing');
  readonly #search = this.own(new WordsCriterion<this>(this, 'search'));
  readonly #situation = this.own(new SituationCriterion<this>(this, 'situation', () => this.situationDay));
  marketing() {
    return this.#marketing;
  }
  customerId() {
    return this.#customerId;
  }
  unitId() {
    return this.#unitId;
  }
  cpf() {
    return this.#cpf;
  }
  name() {
    return this.#name;
  }
  email() {
    return this.#email;
  }
  referredBy() {
    return this.#referredBy;
  }
  createdAt() {
    return this.#createdAt;
  }
  balance() {
    return this.#balance;
  }
  /**
   * Every word appears in the name, the CPF, the e-mail or one of the phones, accent- and case-insensitive
   * (`words(text)`).
   */
  search() {
    return this.#search;
  }
  /** The situation on the day given by `on(day)`. */
  situation() {
    return this.#situation;
  }
  /** The situation's reference day. */
  on(day: string): this {
    this.situationDay = day;
    return this;
  }
}
