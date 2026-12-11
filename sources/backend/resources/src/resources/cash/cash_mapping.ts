/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads of the `cash` subject: finding the cash register (404), the day's open cash register (a sale's
 * payment uses it too) and the cash register with the day's totals.
 */
import { CashErrors, PAYMENT_METHODS, type CashRegister, type CashSummary, type PaymentMethod } from 'petshop-shared-api';
import { CashRegisterCriteria, SaleCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import type { Caller } from '../../rest/params';
import { cashOf, expectedCash } from 'petshop-backend-domain';

/** The cash register of one of the user's units; otherwise, 404. */
export async function findRegister(caller: Caller, id: number): Promise<CashRegister> {
  const register = await caller.repo.cashRegisters.fetchById(id);
  if (!register || !caller.user.unitIds.includes(register.unitId)) throw fail(CashErrors.NotFound, 'notFound.register');
  return register;
}

/** The unit's open cash register on the day. */
export async function openRegister(caller: Caller, unitId: number, date: string): Promise<CashRegister | undefined> {
  const registers = await caller.repo.cashRegisters.list(new CashRegisterCriteria().unitId().eq(unitId).date().eq(date));
  return registers.find((r) => r.closing === null);
}

/** Cash register with the day's totals. */
export async function cashRow(caller: Caller, register: CashRegister): Promise<CashSummary> {
  const { repo } = caller;
  const sales = await repo.sales.list(new SaleCriteria().cashId().eq(register.id).status().eq('paid'));
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, 0])) as Record<PaymentMethod, number>;
  let saleCount = 0;
  let cashIn = 0;
  for (const sale of sales) {
    saleCount++;
    cashIn += cashOf(sale);
    for (const p of sale.payments) byMethod[p.method] += p.amount;
  }
  return {
    ...register,
    unitName: (await repo.units.fetchById(register.unitId))?.name ?? '',
    saleCount,
    byMethod,
    cashSales: cashIn,
    expected: expectedCash(register, cashIn),
  };
}
