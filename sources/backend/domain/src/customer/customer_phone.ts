/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Customer } from './customer';

/**
 * A phone of a customer (child of `Customer`, owned: written with the customer).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class CustomerPhone {
  declare customer?: Customer;
  /** Position in the list, from 1. */
  declare position?: number;
  /** Digits only. */
  declare phone?: string;
}
