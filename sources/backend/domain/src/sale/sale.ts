/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { SaleStatus } from 'petshop-shared-api';
import type { Unit } from '../unit/unit';
import type { CashRegister } from '../cash_register/cash_register';
import type { User } from '../user/user';
import type { Customer } from '../customer/customer';
import type { SaleItem } from './sale_item';
import type { SalePayment } from './sale_payment';

/**
 * A sale (point of sale).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Sale {
  declare id?: number;
  declare unit?: Unit;
  declare cashRegister?: CashRegister;
  declare seller?: User;
  /** Absent for an anonymous sale. */
  declare customer?: Customer;
  declare status?: SaleStatus;
  /** In order (child table `sale_items`). */
  declare items?: SaleItem[];
  /** In order (child table `sale_payments`). */
  declare payments?: SalePayment[];
  /** In cents. */
  declare total?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  declare at?: string;
  /** Derived, read-only: the sum of the items' quantities. */
  declare itemCount?: number;
}
