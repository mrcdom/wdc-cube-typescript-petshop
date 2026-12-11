/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Display lines of the cash register (methods, movements, history) and today's date.
 */
import { formatDate, formatDateTime, formatMoney, PAYMENT_METHODS, type PaymentMethod } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { Clock } from '../../../../infra/index';
import { PAYMENT_METHOD_LABELS } from '../sales/sales.vocab';
import type { CashMovement, CashSummary } from 'petshop-shared-api';

/** Today (`YYYY-MM-DD`), by the application clock (the same local day as the API, which runs in the browser). */
export function todayIso(): string {
  return Clock.INSTANCE.today();
}

/** Signed difference ("+ R$ 5,00", "− R$ 12,30", "sem diferença"). */
export function differenceLabelOf(cents: number | null): string {
  if (cents === null) return '';
  if (cents === 0) return t('cash.noDifference');
  return `${cents > 0 ? '+' : '−'} ${formatMoney(Math.abs(cents))}`;
}

/** Status of a cash register. */
export type CashStatus = 'no_register' | 'open' | 'closed';

/** Status of the cash register (or of its absence). */
export function cashStatusOf(register: CashSummary | undefined): CashStatus {
  if (!register) return 'no_register';
  return register.closing === null ? 'open' : 'closed';
}

/** Received with one method. */
export interface MethodLine {
  readonly method: PaymentMethod;
  readonly label: string;
  /** Cents. */
  readonly amount: number;
  readonly amountLabel: string;
}

/** The amount received per method, in the order of the methods. */
export function methodLinesOf(register: CashSummary): MethodLine[] {
  return PAYMENT_METHODS.map((method) => ({
    method,
    label: PAYMENT_METHOD_LABELS[method],
    amount: register.byMethod[method] ?? 0,
    amountLabel: formatMoney(register.byMethod[method] ?? 0),
  }));
}

/** Movement, for the grid. */
export interface MovementLine {
  readonly key: string;
  readonly at: string;
  readonly atLabel: string;
  readonly kindLabel: string;
  /** Cents, signed (withdrawal negative). */
  readonly amount: number;
  readonly amountLabel: string;
  readonly note: string;
}

/** The movements, from newest to oldest. */
export function movementLinesOf(movements: readonly CashMovement[]): MovementLine[] {
  return movements
    .map((movement, index) => {
      const amount = movement.kind === 'withdrawal' ? -movement.amount : movement.amount;
      return {
        key: String(index),
        at: movement.at,
        atLabel: formatDateTime(movement.at).slice(11) || formatDateTime(movement.at),
        kindLabel: movement.kind === 'withdrawal' ? t('cash.movement.withdrawal') : t('cash.movement.top_up'),
        amount,
        amountLabel: `${amount < 0 ? '−' : '+'} ${formatMoney(Math.abs(amount))}`,
        note: movement.note,
      };
    })
    .reverse();
}

/** Sum of the movements of one kind, in cents. */
export function movementTotal(movements: readonly CashMovement[], kind: CashMovement['kind']): number {
  return movements.filter((movement) => movement.kind === kind).reduce((sum, movement) => sum + movement.amount, 0);
}

/** History row (one cash register per day). */
export interface HistoryLine {
  /** ISO date (row id). */
  readonly date: string;
  readonly dateLabel: string;
  readonly statusLabel: string;
  readonly saleCount: number;
  readonly openingLabel: string;
  readonly expectedLabel: string;
  readonly closingLabel: string;
  /** Cents, or `null` if open. */
  readonly difference: number | null;
  readonly differenceLabel: string;
}

/** The day, for display ("sex, 04/12/2026"; "Fri, 12/04/2026"): the language's abbreviated weekday, without the period. */
export function dayLabelOf(iso: string): string {
  const weekday = I18n.INSTANCE.date(iso, { weekday: 'short' }).replace(/\.$/, '');
  return `${weekday}, ${formatDate(iso)}`;
}

/** The history row of a cash register. */
export function historyLineOf(register: CashSummary): HistoryLine {
  const status = cashStatusOf(register);
  return {
    date: register.date,
    dateLabel: dayLabelOf(register.date),
    statusLabel: status === 'open' ? t('cash.open') : t('cash.closed'),
    saleCount: register.saleCount,
    openingLabel: formatMoney(register.opening),
    expectedLabel: formatMoney(register.expected),
    closingLabel: register.closing === null ? '—' : formatMoney(register.closing),
    difference: register.difference,
    differenceLabel: register.difference === null ? '—' : differenceLabelOf(register.difference),
  };
}
