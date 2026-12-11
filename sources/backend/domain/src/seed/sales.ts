/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sales (~20 thousand, ~60 thousand items) and cash registers (1 per unit per open day), over the 6 months up to
 * the anchor date. The customers' (on-account) balance comes from the recent on-account sales.
 */
import type { CashRegister, Customer, PaymentMethod, Product, Sale, Service, Unit, User } from 'petshop-shared-api';
import { addDays, at, dayNumber, minutesOf } from '../util/dates';
import type { Rng } from '../util/random';
import type { SeedContext } from './context';
import { openHours } from './schedule';
import { columns, tx } from './text';

const CHANGE_FUND = tx('Change fund', 'Troco', 'Fondo cassa');
const SAFE_DEPOSIT = tx('Deposit to safe', 'Depósito no cofre', 'Versamento in cassaforte');

/** Default cash register opening amount (R$ 200.00). */
export const CASH_OPENING = 20_000;

const UNIT_FACTOR: Record<number, number> = { 1: 1.35, 2: 0.8, 3: 0.95, 4: 0.9 };
const SALES_PER_DAY = 35.5;

/** Cash amount of a sale (what goes into the drawer). */
export function cashOf(sale: Sale): number {
  return sale.status === 'paid' ? sale.payments.filter((p) => p.method === 'cash').reduce((sum, p) => sum + p.amount, 0) : 0;
}

/** Total of a sale from its items. */
export function totalOf(items: Sale['items']): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity - item.discount, 0);
}

function sampler(rng: Rng, weights: Float64Array): () => number {
  const cumulative = new Float64Array(weights.length);
  let total = 0;
  for (let i = 0; i < weights.length; i++) cumulative[i] = total += weights[i]!;
  return () => {
    const target = rng.next() * total;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid]! < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
}

/** Generates sales and cash registers; adjusts the customers' balance (on account). */
export function generateSales(
  ctx: SeedContext,
  units: readonly Unit[],
  users: readonly User[],
  customers: Customer[],
  products: readonly Product[],
  services: readonly Service[],
  pop: Float64Array,
): { sales: Sale[]; cash: CashRegister[] } {
  const rng = ctx.rng('vendas');
  const pickProduct = sampler(rng, pop);
  const productById = (id: number) => products[id - 1]!;
  const sellable = services.filter((s) => s.category !== 'boarding' && s.prices.M > 0);
  const customersByUnit = new Map<number, Customer[]>();
  for (const c of customers) customersByUnit.set(c.unitId, [...(customersByUnit.get(c.unitId) ?? []), c]);
  const sellers = (unitId: number) =>
    users.filter((u) => (u.profile === 'cashier' || u.profile === 'receptionist' || u.profile === 'manager') && u.unitIds.includes(unitId));
  const nowMinutes = minutesOf(ctx.now);
  const anchorDay = dayNumber(ctx.anchor);
  const sales: Sale[] = [];
  const cash: CashRegister[] = [];

  for (let day = dayNumber(ctx.first); day <= anchorDay; day++) {
    const date = addDays(ctx.anchor, day - anchorDay);
    const today = day === anchorDay;
    const daySales: Sale[] = [];
    for (const unit of units) {
      const hours = openHours(unit, date);
      if (!hours) continue;
      const [open, closeTime] = hours;
      const close = today ? Math.min(closeTime, nowMinutes) : closeTime;
      const register: CashRegister = { id: cash.length + 1, unitId: unit.id, date, opening: CASH_OPENING, movements: [], closing: null, difference: null };
      cash.push(register);
      const span = (closeTime - open) / 600;
      const expected = (SALES_PER_DAY * UNIT_FACTOR[unit.id]! * span * (close - open)) / Math.max(1, closeTime - open);
      const count = Math.max(0, Math.round(expected * (0.75 + rng.next() * 0.5)));
      const team = sellers(unit.id);
      const pool = customersByUnit.get(unit.id)!;
      for (let i = 0; i < count; i++) {
        const minute = rng.int(open, Math.max(open, close - 1));
        const items: Sale['items'] = [];
        const lines = rng.weighted([
          [1, 18],
          [2, 24],
          [3, 22],
          [4, 16],
          [5, 11],
          [6, 9],
        ] as const);
        const discount = rng.chance(0.1) ? rng.pick([0.05, 0.1]) : 0;
        for (let j = 0; j < lines; j++) {
          if (rng.chance(0.2)) {
            const service = rng.pick(sellable);
            const size = rng.pick(['S', 'M', 'M', 'L', 'XL'] as const);
            const price = service.prices[size];
            items.push({ kind: 'service', refId: service.id, quantity: 1, price, discount: Math.round(price * discount) });
          } else {
            const product = productById(Math.max(1, pickProduct()));
            if (items.some((item) => item.kind === 'product' && item.refId === product.id)) continue;
            const quantity = rng.weighted([
              [1, 70],
              [2, 20],
              [3, 7],
              [4, 3],
            ] as const);
            items.push({ kind: 'product', refId: product.id, quantity, price: product.price, discount: Math.round(product.price * quantity * discount) });
          }
        }
        if (!items.length) continue;
        const total = totalOf(items);
        const customer = rng.chance(0.7) ? rng.pick(pool) : null;
        const method: PaymentMethod = rng.weighted([
          ['cash', 18],
          ['pix', 32],
          ['debit', 20],
          ['credit', 25],
          ['on_account', customer ? 5 : 0],
        ] as const);
        const payments: Sale['payments'] = [];
        if (method !== 'on_account' && method !== 'cash' && total > 6000 && rng.chance(0.08)) {
          const part = Math.round((total * rng.int(20, 60)) / 100);
          payments.push({ method: 'cash', amount: part, installments: 1 }, { method, amount: total - part, installments: 1 });
        } else {
          const installments = method === 'credit' && total > 20000 ? rng.int(1, Math.min(6, Math.floor(total / 10000))) : 1;
          payments.push({ method, amount: total, installments });
        }
        daySales.push({
          id: 0,
          unitId: unit.id,
          cashId: register.id,
          sellerId: rng.pick(team).id,
          customerId: customer?.id ?? null,
          status: rng.chance(0.02) ? 'cancelled' : 'paid',
          items,
          payments,
          total,
          at: at(date, minute),
        });
      }
    }
    daySales.sort((a, b) => a.at.localeCompare(b.at) || a.unitId - b.unitId);
    for (const sale of daySales) {
      sale.id = sales.length + 1;
      sales.push(sale);
    }
  }

  // cash registers: withdrawals when the drawer fills up; closing with an occasional discrepancy
  const cashByRegister = new Map<number, number>();
  for (const sale of sales) if (sale.cashId) cashByRegister.set(sale.cashId, (cashByRegister.get(sale.cashId) ?? 0) + cashOf(sale));
  for (const register of cash) {
    const today = register.date === ctx.anchor;
    const cashIn = cashByRegister.get(register.id) ?? 0;
    const hours = openHours(units[register.unitId - 1]!, register.date)!;
    if (rng.chance(0.05)) register.movements.push({ kind: 'top_up', amount: 5000, at: at(register.date, hours[0] + 30), ...columns('note', CHANGE_FUND) });
    let drawer = register.opening + cashIn;
    for (let k = 0; drawer > 60_000 && k < 2; k++) {
      const amount = Math.round((drawer * 0.6) / 1000) * 1000;
      const minute = Math.min(hours[0] + 240 + k * 120, today ? nowMinutes - 5 : hours[1] - 10);
      register.movements.push({ kind: 'withdrawal', amount, at: at(register.date, minute), ...columns('note', SAFE_DEPOSIT) });
      drawer -= amount;
    }
    if (today) continue;
    const expected = expectedCash(register, cashIn);
    register.difference = rng.chance(0.8) ? 0 : rng.int(-3000, 1500);
    register.closing = expected + register.difference;
  }

  // on-account sales from the last 60 days become a debt balance; some customers have credit
  for (const sale of sales) {
    if (sale.status !== 'paid' || !sale.customerId || anchorDay - dayNumber(sale.at) > 60) continue;
    const onAccount = sale.payments.filter((p) => p.method === 'on_account').reduce((sum, p) => sum + p.amount, 0);
    if (onAccount) customers[sale.customerId - 1]!.balance -= onAccount;
  }
  for (const customer of customers) if (customer.balance === 0 && rng.chance(0.02)) customer.balance = rng.int(1, 10) * 1000;
  return { sales, cash };
}

/** Cash expected in the drawer: opening + cash sales + top-ups − withdrawals. */
export function expectedCash(register: CashRegister, cashIn: number): number {
  let total = register.opening + cashIn;
  for (const m of register.movements) total += m.kind === 'top_up' ? m.amount : -m.amount;
  return total;
}
