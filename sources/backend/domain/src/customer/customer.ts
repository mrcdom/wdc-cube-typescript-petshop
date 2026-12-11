/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CustomerSituation } from 'petshop-shared-api';
import type { Unit } from '../unit/unit';
import type { Pet } from '../pet/pet';
import type { CustomerPhone } from './customer_phone';

/**
 * A customer (pet owner).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Customer {
  declare id?: number;
  declare name?: string;
  declare cpf?: string;
  /** Phones, in order (child table `customer_phones`). */
  declare phones?: CustomerPhone[];
  declare email?: string;
  declare cep?: string;
  declare address?: string;
  /** Who referred them (a customer; no foreign key: the referrer may be deleted). */
  declare referredBy?: Customer;
  declare marketing?: boolean;
  /** Balance (store credit is negative), in cents. */
  declare balance?: number;
  /** `YYYY-MM-DDTHH:MM`. */
  declare createdAt?: string;
  declare unit?: Unit;
  declare pets?: Pet[];
  /** Derived, read-only: how many pets. */
  declare petCount?: number;
  /** Derived, read-only: the situation on the reference day (the criteria's `on`, or the context's today). */
  declare situation?: CustomerSituation;
}
