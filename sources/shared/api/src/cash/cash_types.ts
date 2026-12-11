/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `cash` (resource `/cash-registers`): each unit's daily cash register, the movements (withdrawal, deposit), the
 * totals the API returns and the errors common to the subject's actions.
 */
import { restError, RestErrors } from '../rest_error';
import type { PaymentMethod } from '../sales/sale_types';

/** A unit's daily cash register. */
export interface CashRegister {
  id: number;
  unitId: number;
  date: string;
  opening: number;
  movements: { kind: 'withdrawal' | 'top_up'; amount: number; at: string; note: string }[];
  closing: number | null;
  difference: number | null;
}

/** Cash movement. */
export type CashMovement = CashRegister['movements'][number];

/** Kind of cash movement. */
export type CashMovementKind = CashMovement['kind'];

/** Cash register with the day's totals (what the API returns). */
export interface CashSummary extends CashRegister {
  /** Unit name. */
  unitName: string;
  /** Sales paid at the register. */
  saleCount: number;
  /** Received per payment method, in cents. */
  byMethod: Record<PaymentMethod, number>;
  /** Cash sales, in cents. */
  cashSales: number;
  /** Cash expected in the drawer: opening + cash sales + deposits − withdrawals. */
  expected: number;
}

/** The subject's errors. */
export const CashErrors = {
  /** The cash register does not exist or belongs to another user's unit. */
  NotFound: restError(404, 'not_found', 'cash.not_found', 'cash register does not exist'),
  /** There is already a cash register today in the unit. */
  AlreadyOpen: restError(409, 'conflict', 'cash.already_open', 'cash register already open today'),
  /** The cash register is already closed. */
  AlreadyClosed: restError(409, 'conflict', 'cash.already_closed', 'cash register already closed'),
  /** Withdrawal greater than the cash expected in the drawer. */
  WithdrawalTooHigh: restError(409, 'conflict', 'cash.withdrawal_too_high', 'withdrawal greater than expected'),
  /**
   * There are draft sales on the day: closing asks for confirmation (`force`). Its own code, so the client can decide
   * without reading the text (which comes in the caller's language).
   */
  DraftSales: restError(409, 'draft_sales', 'cash.drafts_pending', 'draft sales on the day'),
  /** Invalid field: generic. */
  Invalid: RestErrors.Validation,
} as const;
