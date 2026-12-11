/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Unit } from '../unit/unit';
import type { Sale } from '../sale/sale';
import type { CashMovement } from './cash_movement';

/**
 * A cash register (one per unit and day).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class CashRegister {
  declare id?: number;
  declare unit?: Unit;
  /** `YYYY-MM-DD`. */
  declare date?: string;
  /** In cents. */
  declare opening?: number;
  /** In order (child table `cash_movements`). */
  declare movements?: CashMovement[];
  /** In cents; absent while open. */
  declare closing?: number;
  /** In cents; absent while open. */
  declare difference?: number;
  /** The sales paid at the register (`sales.cash_id`); a collection, filtered by the `SaleCriteria` it carries. */
  declare sales?: Sale[];
}
