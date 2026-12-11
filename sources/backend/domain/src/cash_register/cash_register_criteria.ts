/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { CashRegister } from './cash_register';

/** The provisioned orderings (`withOrderBy`); each breaks ties by the key. */
export const CashRegisterOrderBy = {
  /** Most recent day first (the unit's cash registers). */
  MOST_RECENT_FIRST: 'MOST_RECENT_FIRST',
} as const;

export class CashRegisterCriteria extends PetshopCriteria<CashRegister> {
  readonly #cashId = this.comparable<number>('cashId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #date = this.comparable<string>('date');
  readonly #open = this.comparable<boolean>('open');
  cashId() {
    return this.#cashId;
  }
  unitId() {
    return this.#unitId;
  }
  date() {
    return this.#date;
  }
  /** Whether the register is still open (no closing yet). */
  open() {
    return this.#open;
  }
}
