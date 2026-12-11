/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customer's situation as an SQL expression (the `situation` criterion and the ordering by it in
 * `CustomerCriteria`): the same rule as the core's `situationFrom` and `lastActivity`.
 *
 * - `debtor`: negative balance;
 * - `active`: the most recent of the registration, the last non-cancelled visit of one of their pets and the last paid
 *   sale to them (the latter two only up to the reference day) is at most `INACTIVE_AFTER_DAYS` days old;
 * - `inactive`: the rest.
 *
 * The two per-customer subqueries use the indexes `pets_customer`, `visits_pet` and `sales_customer`.
 */
import { INACTIVE_AFTER_DAYS } from 'petshop-backend-domain';
import { inline, sql, type Field } from 'wdc-framework-sql';
import type { PetshopTable } from './tables';

/** The situation (`'active' | 'inactive' | 'debtor'`) of the customer in row `t` on the day (`YYYY-MM-DD`). */
export function situationExpr(t: PetshopTable, day: string): Field<string> {
  const id = t.cols['id']!;
  const next = sql`(${day}::date + 1)`;
  const lastVisit = sql`(SELECT max(v.start)::date FROM visits v JOIN pets p ON p.id = v.pet_id
    WHERE p.customer_id = ${id} AND v.status <> 'cancelled' AND v.start < ${next})`;
  const lastSale = sql`(SELECT max(s.at)::date FROM sales s WHERE s.customer_id = ${id} AND s.status = 'paid' AND s.at < ${next})`;
  return sql<string>`(CASE WHEN ${t.cols['balance']!} < 0 THEN 'debtor'
    WHEN GREATEST(${t.cols['created_at']!}::date, ${lastVisit}, ${lastSale}) >= ${day}::date - ${inline(String(INACTIVE_AFTER_DAYS))} THEN 'active'
    ELSE 'inactive' END)`;
}
