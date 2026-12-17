/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `cash` subject on the server: the implementations for the day's cash register (the table the worker router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { CashMovementCreateImpl } from './CashMovementCreateImpl';
import { CashRegisterCloseImpl } from './CashRegisterCloseImpl';
import { CashRegisterCreateImpl } from './CashRegisterCreateImpl';
import { CashRegisterGetImpl } from './CashRegisterGetImpl';
import { CashRegisterQueryImpl } from './CashRegisterQueryImpl';

export { CashMovementCreateImpl, CashRegisterCloseImpl, CashRegisterCreateImpl, CashRegisterGetImpl, CashRegisterQueryImpl };

/** The subject's implementations, in the router's lookup order (the same as the old routes). */
export const CASH_API: readonly ApiImpl[] = [
  new CashRegisterQueryImpl(),
  new CashRegisterGetImpl(),
  new CashRegisterCreateImpl(),
  new CashMovementCreateImpl(),
  new CashRegisterCloseImpl(),
];
