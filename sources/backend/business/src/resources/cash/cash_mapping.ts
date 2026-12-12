/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads of the `cash` subject: finding the cash register (404), the day's open cash register (a sale's
 * payment uses it too) and the cash register with the day's totals. The row comes from a single query: the unit's
 * name, the movements and the register's paid sales with their payments are fields of the projection
 * (`CashRegister.unit`, `movements`, `sales`), the totals computed from them here (bean → DTO).
 */
import { CashErrors, PAYMENT_METHODS, type CashRegister as CashRegisterDto, type CashSummary, type PaymentMethod } from 'petshop-shared-api';
import { CashRegisterCriteria, fetchOne, SaleCriteria, type CashRegister } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import type { Caller } from '../../rest/params';
import { cashOf, expectedCash } from 'petshop-backend-domain';

const PV = ProjectionValues.INSTANCE;

/** The movements' fields. */
export const movementsProjection = () => PV.singletonList({ kind: 'withdrawal' as const, amount: PV.i32, at: PV.str, note: PV.str });

/** The row: the record (with the movements), the unit's name and the paid sales' payments (the day's totals). */
// prettier-ignore
export function cashRowProjection(): CashRegister {
  return {
    id:         PV.i64,
    unit:       { id: PV.i64, name: PV.str },
    date:       PV.str,
    opening:    PV.i32,
    movements:  movementsProjection(),
    closing:    PV.i32,
    difference: PV.i32,
    sales:      PV.singletonList({ id: PV.i64, status: 'paid', payments: PV.singletonList({ method: 'cash' as const, amount: PV.i32 }) }, new SaleCriteria().status().eq('paid')),

  };
};

/** The API's record of a cash register bean (fetched with `cashRowProjection`). */
export function cashRegisterOf(register: CashRegister): CashRegisterDto {
  return {
    id: register.id!,
    unitId: register.unit?.id ?? 0,
    date: register.date ?? '',
    opening: register.opening ?? 0,
    movements: (register.movements ?? []).map((m) => ({ kind: m.kind ?? 'withdrawal', amount: m.amount ?? 0, at: m.at ?? '', note: m.note ?? '' })),
    closing: register.closing ?? null,
    difference: register.difference ?? null,
  };
}

/** Cash register with the day's totals, from a bean fetched with `cashRowProjection`. */
export function cashRowOf(bean: CashRegister): CashSummary {
  const register = cashRegisterOf(bean);
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, 0])) as Record<PaymentMethod, number>;
  let saleCount = 0;
  let cashIn = 0;
  for (const sale of bean.sales ?? []) {
    const payments = (sale.payments ?? []).map((p) => ({ method: p.method ?? 'cash', amount: p.amount ?? 0 }));
    saleCount++;
    cashIn += cashOf({ status: sale.status ?? 'paid', payments });
    for (const p of payments) byMethod[p.method] += p.amount;
  }
  return { ...register, unitName: bean.unit?.name ?? '', saleCount, byMethod, cashSales: cashIn, expected: expectedCash(register, cashIn) };
}

/** The cash register of one of the user's units (the bean, with the row's projection); otherwise, 404. */
export async function findRegister(caller: Caller, id: number): Promise<CashRegister> {
  // prettier-ignore
  const register = await caller.repo.cashRegisters.fetchById(id, cashRowProjection());
  if (!register || !caller.user.unitIds.includes(register.unit?.id ?? -1)) throw fail(CashErrors.NotFound, 'notFound.register');
  return register;
}

/** The row of the cash register with this id (after a write: read again in one query). */
export async function cashRowById(caller: Caller, id: number): Promise<CashSummary> {
  // prettier-ignore
  const register = await caller.repo.cashRegisters.fetchById(id, cashRowProjection());
  return cashRowOf(register!);
}

/** The unit's open cash register on the day (its key). */
export async function openRegister(caller: Caller, unitId: number, date: string): Promise<CashRegister | null> {
  // prettier-ignore
  return fetchOne(caller.repo.cashRegisters, new CashRegisterCriteria()
    .unitId().eq(unitId)
    .date().eq(date)
    .open().eq(true)
    .withProjection({ id: PV.i64 }));
}
