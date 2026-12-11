/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { PaymentMethod } from 'petshop-shared-api';
import type { Sale } from './sale';

/**
 * A payment of a sale (child of `Sale`, owned).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class SalePayment {
  declare sale?: Sale;
  /** Position in the list, from 1. */
  declare position?: number;
  declare method?: PaymentMethod;
  /** In cents. */
  declare amount?: number;
  declare installments?: number;
}
