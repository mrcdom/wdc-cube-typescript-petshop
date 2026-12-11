/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CashRegister } from './cash_register';

/**
 * A withdrawal or top-up of a cash register (child of `CashRegister`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class CashMovement {
  declare cashRegister?: CashRegister;
  /** Position in the list, from 1. */
  declare position?: number;
  declare kind?: 'withdrawal' | 'top_up';
  /** In cents. */
  declare amount?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  declare at?: string;
  /** Translatable. */
  declare note?: string;
}
