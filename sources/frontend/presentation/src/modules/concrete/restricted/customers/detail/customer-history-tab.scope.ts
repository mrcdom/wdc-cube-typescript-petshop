/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the "History" tab of the customer record: visits and purchases, most recent first.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** An event of the history (visit or purchase). */
@Observable
export class CustomerEventScope extends Scope {
  /** ISO date and time (for sorting). */
  @observe() at = '';
  @observe() whenLabel = '';
  @observe() kind: 'visit' | 'purchase' = 'visit';
  @observe() kindLabel = '';
  @observe() description = '';
  @observe() statusLabel = '';
  /** Cents. */
  @observe() amount = 0;
  @observe() amountLabel = '';
}

/** "History" tab. */
@Observable
export class CustomerHistoryTabScope extends Scope {
  @observe() events: CustomerEventScope[] = [];
  @observe() loading = false;
  @observe() error?: string;
  /** Sum of the paid purchases, in cents. */
  @observe() spent = 0;
  @observe() spentLabel = '';
  @observe() visitCount = 0;
  @observe() lastVisitLabel = '';

  onRetry = Scope.ASYNC_ACTION;
}
