/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class CashRegisterCriteria extends PetshopCriteria {
  readonly #cashId = this.comparable<number>('cashId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #date = this.comparable<string>('date');
  cashId() {
    return this.#cashId;
  }
  unitId() {
    return this.#unitId;
  }
  date() {
    return this.#date;
  }
}
