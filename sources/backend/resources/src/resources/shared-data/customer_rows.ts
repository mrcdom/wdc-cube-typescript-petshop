/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Linhas de tutor e a situação do tutor.
 */
import type { Customer, CustomerRow, CustomerSituation } from 'petshop-shared-api';
import { PetCriteria, SaleCriteria, UnitCriteria, VisitCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';
import { situationFrom } from 'petshop-backend-domain';
import { dayNumber } from 'petshop-backend-domain/util/dates';
import { memo } from './memo';

/** Dia (desde 1970) da última atividade de cada tutor: atendimento não cancelado ou compra. */
export function lastActivity(data: PetshopData, today: string): Promise<Map<number, number>> {
  return memo(data, `atividade:${today}`, [data.visits, data.sales, data.pets], async () => {
    const todayDay = dayNumber(today);
    const owner = new Map((await data.pets.list(new PetCriteria())).map((p) => [p.id, p.customerId]));
    const last = new Map<number, number>();
    const touch = (customerId: number | undefined, day: number) => {
      if (customerId !== undefined && day <= todayDay && day > (last.get(customerId) ?? -Infinity)) last.set(customerId, day);
    };
    for (const v of await data.visits.list(new VisitCriteria())) if (v.status !== 'cancelled') touch(owner.get(v.petId), dayNumber(v.start));
    for (const s of await data.sales.list(new SaleCriteria().status().eq('paid'))) if (s.customerId) touch(s.customerId, dayNumber(s.at));
    return last;
  });
}

/** Situação do tutor (ativo, inativo, devedor) na data. */
export async function situationOf(data: PetshopData, customer: Customer, today: string): Promise<CustomerSituation> {
  return situationFrom(customer.balance, (await lastActivity(data, today)).get(customer.id), dayNumber(today), dayNumber(customer.createdAt));
}

/** Linha de tutor. */
export async function customerRow(data: PetshopData, customer: Customer, today: string): Promise<CustomerRow> {
  return {
    ...customer,
    petCount: await data.pets.count(new PetCriteria().customerId().eq(customer.id)),
    situation: await situationOf(data, customer, today),
    unitName: (await data.units.fetchById(customer.unitId))?.name ?? '',
  };
}

/**
 * Linhas de tutor em lote (listagens): as contagens de pets, as unidades e a última atividade lidas uma vez, em vez
 * de duas leituras por tutor (no SQL, 2400 tutores eram ~4800 consultas). Mesmo resultado de `customerRow`.
 */
export async function customerRows(data: PetshopData, customers: readonly Customer[], today: string): Promise<CustomerRow[]> {
  if (customers.length === 0) return [];
  const [pets, units, last] = await Promise.all([data.pets.list(new PetCriteria()), data.units.list(new UnitCriteria()), lastActivity(data, today)]);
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
 * Linhas de tutor com a situação já conhecida (calculada pelo repositório: critério `situation`): as contagens de
 * pets e as unidades lidas uma vez; com poucos tutores (uma página), só os pets deles. Mesmo resultado de `customerRow`.
 */
export async function customerRowsWith(
  data: PetshopData,
  customers: readonly Customer[],
  situation: (customer: Customer) => CustomerSituation,
): Promise<CustomerRow[]> {
  if (customers.length === 0) return [];
  const ids = customers.map((c) => c.id);
  const [pets, units] = await Promise.all([
    data.pets.list(ids.length <= 100 ? new PetCriteria().customerId().in(ids) : new PetCriteria()),
    data.units.list(new UnitCriteria()),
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
