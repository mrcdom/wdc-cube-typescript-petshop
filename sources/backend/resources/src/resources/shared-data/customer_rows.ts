/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Customer rows and the customer situation.
 */
import type { Customer, CustomerRow, CustomerSituation } from 'petshop-shared-api';
import { PetCriteria, SaleCriteria, UnitCriteria, VisitCriteria } from 'petshop-backend-domain';
import type { PetshopRepo } from 'petshop-backend-domain';
import { situationFrom } from 'petshop-backend-domain';
import { dayNumber } from 'petshop-backend-domain/util/dates';
import { memo } from './memo';

/** Day (since 1970) of each customer's last activity: a non-cancelled visit or a purchase. */
export function lastActivity(repo: PetshopRepo, today: string): Promise<Map<number, number>> {
  return memo(repo, `activity:${today}`, [repo.visits, repo.sales, repo.pets], async () => {
    const todayDay = dayNumber(today);
    const owner = new Map((await repo.pets.list(new PetCriteria())).map((p) => [p.id, p.customerId]));
    const last = new Map<number, number>();
    const touch = (customerId: number | undefined, day: number) => {
      if (customerId !== undefined && day <= todayDay && day > (last.get(customerId) ?? -Infinity)) last.set(customerId, day);
    };
    for (const v of await repo.visits.list(new VisitCriteria())) if (v.status !== 'cancelled') touch(owner.get(v.petId), dayNumber(v.start));
    for (const s of await repo.sales.list(new SaleCriteria().status().eq('paid'))) if (s.customerId) touch(s.customerId, dayNumber(s.at));
    return last;
  });
}

/** The customer's situation (active, inactive, debtor) on the date. */
export async function situationOf(repo: PetshopRepo, customer: Customer, today: string): Promise<CustomerSituation> {
  return situationFrom(customer.balance, (await lastActivity(repo, today)).get(customer.id), dayNumber(today), dayNumber(customer.createdAt));
}

/** Customer row. */
export async function customerRow(repo: PetshopRepo, customer: Customer, today: string): Promise<CustomerRow> {
  return {
    ...customer,
    petCount: await repo.pets.count(new PetCriteria().customerId().eq(customer.id)),
    situation: await situationOf(repo, customer, today),
    unitName: (await repo.units.fetchById(customer.unitId))?.name ?? '',
  };
}

/**
 * Customer rows in bulk (listings): the pet counts, the units and the last activity read once, instead of two reads
 * per customer (in SQL, 2400 customers used to be ~4800 queries). Same result as `customerRow`.
 */
export async function customerRows(repo: PetshopRepo, customers: readonly Customer[], today: string): Promise<CustomerRow[]> {
  if (customers.length === 0) return [];
  const [pets, units, last] = await Promise.all([repo.pets.list(new PetCriteria()), repo.units.list(new UnitCriteria()), lastActivity(repo, today)]);
  const petCount = new Map<number, number>();
  for (const pet of pets) petCount.set(pet.customerId, (petCount.get(pet.customerId) ?? 0) + 1);
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const todayDay = dayNumber(today);
  return customers.map((customer) => ({
    ...customer,
    petCount: petCount.get(customer.id) ?? 0,
    situation: situationFrom(customer.balance, last.get(customer.id), todayDay, dayNumber(customer.createdAt)),
    unitName: unitName.get(customer.unitId) ?? '',
  }));
}

/**
 * Customer rows with the situation already known (computed by the repository: the `situation` criterion): the pet
 * counts and the units read once; with few customers (one page), only their pets. Same result as `customerRow`.
 */
export async function customerRowsWith(
  repo: PetshopRepo,
  customers: readonly Customer[],
  situation: (customer: Customer) => CustomerSituation,
): Promise<CustomerRow[]> {
  if (customers.length === 0) return [];
  const ids = customers.map((c) => c.id);
  const [pets, units] = await Promise.all([
    repo.pets.list(ids.length <= 100 ? new PetCriteria().customerId().in(ids) : new PetCriteria()),
    repo.units.list(new UnitCriteria()),
  ]);
  const petCount = new Map<number, number>();
  for (const pet of pets) petCount.set(pet.customerId, (petCount.get(pet.customerId) ?? 0) + 1);
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  return customers.map((customer) => ({
    ...customer,
    petCount: petCount.get(customer.id) ?? 0,
    situation: situation(customer),
    unitName: unitName.get(customer.unitId) ?? '',
  }));
}
