/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customer's derived values as SQL expressions: the situation (the projected `situation`, the `situation`
 * criterion and the ordering by it), the same rule as the domain's `situationFrom`; and the pet count.
 *
 * - `debtor`: negative balance;
 * - `active`: the most recent of the registration, the last non-cancelled visit of one of their pets and the last paid
 *   sale to them (the latter two only up to the reference day) is at most `INACTIVE_AFTER_DAYS` days old;
 * - `inactive`: the rest.
 *
 * The two per-customer subqueries use the indexes `pets_customer`, `visits_pet` and `sales_customer`. The visits and
 * sales are subjects not converted yet: the subqueries name their tables directly.
 */
import { INACTIVE_AFTER_DAYS } from 'petshop-backend-domain';
import { inline, sql, type Field } from 'wdc-persistence-sql';
import type { EnCustomer } from './en_customer';

/** The situation (`'active' | 'inactive' | 'debtor'`) of the customer in row `t` on the day (`YYYY-MM-DD`). */
export function situationExpr(t: EnCustomer, day: string): Field<string> {
  const next = sql`(${day}::date + 1)`;
  const lastVisit = sql`(SELECT max(situation_v.start)::date FROM visits situation_v JOIN pets situation_p ON situation_p.id = situation_v.pet_id
    WHERE situation_p.customer_id = ${t.ID} AND situation_v.status <> 'cancelled' AND situation_v.start < ${next})`;
  const lastSale = sql`(SELECT max(situation_s.at)::date FROM sales situation_s
    WHERE situation_s.customer_id = ${t.ID} AND situation_s.status = 'paid' AND situation_s.at < ${next})`;
  return sql<string>`(CASE WHEN ${t.BALANCE} < 0 THEN 'debtor'
    WHEN GREATEST(${t.CREATED_AT}::date, ${lastVisit}, ${lastSale}) >= ${day}::date - ${inline(String(INACTIVE_AFTER_DAYS))} THEN 'active'
    ELSE 'inactive' END)`;
}

/** How many pets the customer in row `t` has (index `pets_customer`). */
export function petCountExpr(t: EnCustomer): Field<number> {
  return sql<number>`(SELECT count(*) FROM pets pet_count_p WHERE pet_count_p.customer_id = ${t.ID})`;
}
