/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { CashRegister } from './cash_register';

export class CashRegisterCriteria extends PetshopCriteria<CashRegister> {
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
