/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customer as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the
 * record, `Customer`, and the list row, `CustomerRow`). The row comes from a single query: the unit's name, the pet
 * count and the situation on the reference day are fields of the projection (`Customer.unit`, `petCount`,
 * `situation`), not reads joined here.
 */
import type { Customer as CustomerDto, CustomerRow } from 'petshop-shared-api';
import { Customer, CustomerCriteria, fetchAll, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the phones and the keys of the unit and the referrer): what the API's `Customer` has. */
// prettier-ignore
export function customerRecordProjection(): Customer {
  return {
    id:         PV.i64,
    name:       PV.str,
    cpf:        PV.str,
    phones:     PV.singletonList({ phone: PV.str }),
    email:      PV.str,
    cep:        PV.str,
    address:    PV.str,
    referredBy: { id: PV.i64 },
    marketing:  PV.bool,
    balance:    PV.i32,
    createdAt:  PV.str,
    unit:       { id: PV.i64 },
  };
};

/** The list row: the record plus the unit's name, the pet count and the situation (on the criteria's reference day). */
// prettier-ignore
export function customerRowProjection(): Customer {
  return {
    ...customerRecordProjection(),
    unit:      { id: PV.i64, name: PV.str },
    petCount:  PV.i32,
    situation: 'active',
  };
};

/** The API's record of a customer bean (fetched with `customerRecordProjection`). */
export function customerOf(customer: Customer): CustomerDto {
  return {
    id: customer.id!,
    name: customer.name ?? '',
    cpf: customer.cpf ?? '',
    phones: (customer.phones ?? []).map((p) => p.phone ?? ''),
    email: customer.email ?? '',
    cep: customer.cep ?? '',
    address: customer.address ?? '',
    referredBy: customer.referredBy?.id ?? null,
    marketing: customer.marketing ?? false,
    balance: customer.balance ?? 0,
    createdAt: customer.createdAt ?? '',
    unitId: customer.unit?.id ?? 0,
  };
}

/** The API's row of a customer bean (fetched with `customerRowProjection`). */
export function customerRowOf(customer: Customer): CustomerRow {
  return { ...customerOf(customer), petCount: customer.petCount ?? 0, situation: customer.situation ?? 'active', unitName: customer.unit?.name ?? '' };
}

/** A customer bean from the API's record (for the writes). */
export function customerBeanOf(customer: Omit<CustomerDto, 'id'> & { id?: number }): Customer {
  const bean = new Customer();
  if (customer.id !== undefined) bean.id = customer.id;
  bean.name = customer.name;
  bean.cpf = customer.cpf;
  bean.phones = customer.phones.map((phone) => ({ phone }));
  bean.email = customer.email;
  bean.cep = customer.cep;
  bean.address = customer.address;
  bean.referredBy = customer.referredBy === null ? {} : { id: customer.referredBy };
  bean.marketing = customer.marketing;
  bean.balance = customer.balance;
  bean.createdAt = customer.createdAt;
  bean.unit = { id: customer.unitId };
  return bean;
}

/** The rows of the customers with these ids, in the order of the ids (one query; situation on `today`). */
export async function customerRowsOf(repo: PetshopRepo, ids: readonly number[], today: string): Promise<CustomerRow[]> {
  if (ids.length === 0) return [];
  // prettier-ignore
  const found = await fetchAll(repo.customers, new CustomerCriteria()
    .on(today)
    .customerId().in([...ids])
    .withProjection(customerRowProjection()));
  const byId = new Map(found.map((c) => [c.id!, customerRowOf(c)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** A customer's row (situation on `today`), or `null` when there is none. */
export async function customerRow(repo: PetshopRepo, id: number, today: string): Promise<CustomerRow | null> {
  const [row] = await customerRowsOf(repo, [id], today);
  return row ?? null;
}

/** The names of the customers with these ids (one query; absent ids are left out). */
export async function customerNames(repo: PetshopRepo, ids: readonly number[]): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map();
  // prettier-ignore
  const found = await fetchAll(repo.customers, new CustomerCriteria()
    .customerId().in([...ids])
    .withProjection({ id: PV.i64, name: PV.str }));

  return new Map(found.map((c) => [c.id!, c.name ?? '']));
}
