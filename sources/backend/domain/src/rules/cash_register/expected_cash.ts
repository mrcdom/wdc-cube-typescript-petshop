/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CashRegister } from 'petshop-shared-api';

/** Cash expected in the drawer: opening + cash sales + top-ups − withdrawals. */
export function expectedCash(register: CashRegister, cashIn: number): number {
  let total = register.opening + cashIn;
  for (const m of register.movements) total += m.kind === 'top_up' ? m.amount : -m.amount;
  return total;
}
