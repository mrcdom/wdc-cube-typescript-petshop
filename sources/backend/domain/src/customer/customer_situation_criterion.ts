/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { CustomerSituation } from 'petshop-shared-api';
import { Criterion } from 'wdc-persistence-domain';

/**
 * The customer's situation (`active`, `inactive`, `debtor`) on the criteria's reference day (`CustomerCriteria.on`):
 * debtor if the balance is negative; otherwise active if the last activity (a non-cancelled visit of one of their
 * pets or a paid sale, up to that day) or the registration is at most `INACTIVE_AFTER_DAYS` days old; otherwise
 * inactive (`situationFrom`). The backends compute it in the query (SQL in an expression; memory with the last
 * activity cached per version).
 */
export class SituationCriterion<C> extends Criterion<C, CustomerSituation> {
  readonly #dayOf: () => string | undefined;

  constructor(owner: C, name: string, dayOf: () => string | undefined) {
    super(owner, name);
    this.#dayOf = dayOf;
  }

  /** The reference day (`YYYY-MM-DD`). */
  day(): string {
    return customerSituationDay(this.#dayOf());
  }
}

/** The situation's reference day, required to filter or sort by it. */
export function customerSituationDay(day: string | undefined): string {
  if (!day) throw new Error('customers: situation without the reference day (CustomerCriteria.on)');
  return day;
}
