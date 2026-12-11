/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The contract of the customer record's tabs (dedicated children, pattern 9.1): each tab extends
 * `ChildPresenter<CustomerDetailPresenter, ...>` and implements this contract. The record is the owner — it creates and
 * keeps each tab, and delegates to it its part of `applyParameters` and `publishParameters`; the tab is
 * released with the record (the base takes care of that) or, when the record discards it, after the flip commits.
 * Which tab is active is a parameter of the record (`cfb`), never a place.
 */
import type { Scope } from 'wdc-cube';
import type { CustomerDetailKeys } from './customer-detail.key';
import type { CustomerRow } from 'petshop-shared-api';

/** What a tab offers the record. */
export interface CustomerTabPresenter<S extends Scope = Scope> {
  readonly scope: S;
  /** Establishes (or reestablishes) the tab's state from the record's keys. */
  applyParameters(keys: CustomerDetailKeys, initialization: boolean): Promise<void>;
  /** The tab's minimal identity (the record's tabs have no parameter of their own). */
  publishParameters(keys: CustomerDetailKeys): void;
  /** The customer loaded (or reloaded) by the record. */
  showCustomer(row: CustomerRow): void;
  /** Releases what it needs to (timer, request) and calls `super.release()`. */
  release(): void;
}
