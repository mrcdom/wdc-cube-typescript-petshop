/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customer's derived values in memory: the situation (the projected `situation`, the `situation` criterion and
 * the ordering by it), the same rule as the domain's `situationFrom` and as SQL's expression; and the pet count.
 */
import { dates, situationFrom } from 'petshop-backend-domain';
import type { CustomerSituation } from 'petshop-shared-api';
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow, Tables } from '../tables';

/** The last activity cached per set of tables: recomputed when the day or the version of any table read changes. */
const activityCache = new WeakMap<Tables, { key: string; last: Map<number, number> }>();

/**
 * Day (since 1970) of each customer's last activity up to `day`: a non-cancelled visit of one of their pets or a paid
 * sale (the fields read are not translatable).
 */
function lastActivityOf(tables: Tables, day: string): Map<number, number> {
  const key = `${day}|${tables.visits.version}|${tables.sales.version}|${tables.pets.version}`;
  const hit = activityCache.get(tables);
  if (hit?.key === key) return hit.last;
  const todayDay = dates.dayNumber(day);
  const owner = new Map<number, number>();
  for (const pet of tables.pets.rows()) owner.set(pet.id, pet.customerId);
  const last = new Map<number, number>();
  const touch = (customerId: number | null | undefined, at: string) => {
    const d = dates.dayNumber(at);
    if (customerId != null && d <= todayDay && d > (last.get(customerId) ?? -Infinity)) last.set(customerId, d);
  };
  for (const v of tables.visits.rows()) if (v.status !== 'cancelled') touch(owner.get(v.petId), v.start);
  for (const s of tables.sales.rows()) if (s.status === 'paid' && s.customerId) touch(s.customerId, s.at);
  activityCache.set(tables, { key, last });
  return last;
}

/** Each customer's situation on the day, over the scope's tables. */
export function situationIn(day: string): (row: StoredRow<'customers'>) => CustomerSituation {
  const last = lastActivityOf(MemoryScope.current().db.tables, day);
  const todayDay = dates.dayNumber(day);
  return (r) => situationFrom(r.balance, last.get(r.id), todayDay, dates.dayNumber(r.createdAt));
}

/** The pet count of each customer (by the pets' customer, over the scope's tables). */
const petsByCustomer = MemoryScope.source((db) => db.tables.pets).index!((r) => r.customerId);

/** How many pets the customer has. */
export function petCountOf(row: StoredRow<'customers'>): number {
  return petsByCustomer.get(row.id).length;
}
