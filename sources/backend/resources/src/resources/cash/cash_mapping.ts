/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras comuns do assunto `cash`: achar o caixa (404), o caixa aberto do dia (o pagamento de uma venda também
 * usa) e o caixa com os totais do dia.
 */
import { CashErrors, PAYMENT_METHODS, type CashRegister, type CashSummary, type PaymentMethod } from 'petshop-shared-api';
import { CashRegisterCriteria, SaleCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import type { Caller } from '../../rest/params';
import { cashOf, expectedCash } from 'petshop-backend-domain';

/** O caixa de uma unidade do usuário; senão, 404. */
export async function findRegister(caller: Caller, id: number): Promise<CashRegister> {
  const register = await caller.data.cashRegisters.fetchById(id);
  if (!register || !caller.user.unitIds.includes(register.unitId)) throw fail(CashErrors.NotFound, 'notFound.register');
  return register;
}

/** Caixa aberto da unidade no dia. */
export async function openRegister(caller: Caller, unitId: number, date: string): Promise<CashRegister | undefined> {
  const registers = await caller.data.cashRegisters.list(new CashRegisterCriteria().unitId().eq(unitId).date().eq(date));
  return registers.find((r) => r.closing === null);
}

/** Caixa com os totais do dia. */
export async function cashRow(caller: Caller, register: CashRegister): Promise<CashSummary> {
  const { data } = caller;
  const sales = await data.sales.list(new SaleCriteria().cashId().eq(register.id).status().eq('paga'));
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
    unitName: (await data.units.fetchById(register.unitId))?.name ?? '',
    saleCount,
    byMethod,
    cashSales: cashIn,
    expected: expectedCash(register, cashIn),
  };
}
