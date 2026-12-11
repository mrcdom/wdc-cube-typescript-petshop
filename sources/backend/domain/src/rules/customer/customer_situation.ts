/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A customer's situation (active, inactive, debtor): derived from the balance and the last activity, never stored.
 */
import type { CustomerSituation } from 'petshop-shared-api';

/** Situations, in reading order. */
export const CUSTOMER_SITUATIONS: readonly CustomerSituation[] = ['active', 'inactive', 'debtor'];

/** Days without a visit or a purchase for the customer to be "inactive". */
export const INACTIVE_AFTER_DAYS = 90;

/**
 * A customer's situation from the balance and the day of the last activity (`undefined` = never). Registration
 * counts as activity: a newly registered customer is active, not "inactive" for not having a visit or purchase yet.
 */
export function situationFrom(balance: number, lastActivityDay: number | undefined, todayDay: number, createdDay?: number): CustomerSituation {
  if (balance < 0) return 'debtor';
  const last = Math.max(lastActivityDay ?? -Infinity, createdDay ?? -Infinity);
  return todayDay - last <= INACTIVE_AFTER_DAYS ? 'active' : 'inactive';
}
