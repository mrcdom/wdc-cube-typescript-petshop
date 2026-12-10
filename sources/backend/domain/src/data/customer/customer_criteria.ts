/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import { SituationCriterion } from './customer_situation_criterion';

export class CustomerCriteria extends PetshopCriteria {
  /** Dia de referência (`AAAA-MM-DD`) da situação, para o critério e a ordem `situation`. */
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
  /** A situação no dia de `on(dia)`. */
  situation() {
    return this.#situation;
  }
  /** O dia de referência da situação. */
  on(day: string): this {
    this.situationDay = day;
    return this;
  }
}
