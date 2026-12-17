/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A `Customer` projection as the documents' and a document read as the `Customer` bean, as the SQL repository reads
 * it: the phones as the owned list (`{ phone }`), the unit and the referrer as nested beans, the derived pet count and
 * situation — this one computed for the reference day from the balance, the registration's day and the activity days
 * read (`customerSituationOf`), by the rule of `situationFrom`.
 */
import { Customer, CustomerRepository, INACTIVE_AFTER_DAYS } from 'petshop-backend-domain';
import type { CustomerSituation } from 'petshop-shared-api';
import { InvalidRequestException, ProjectionValues } from 'wdc-persistence-domain';
import type { CustomerDocument } from './customer_document';

const PV = ProjectionValues.INSTANCE;

/** What the list's projection may ask for: the document holds the row, not the relations' other fields. */
// prettier-ignore
const ASKABLE = new Set([
  'id', 'name', 'cpf', 'phones', 'email', 'cep', 'address', 'referredBy', 'marketing', 'balance', 'createdAt', 'unit', 'petCount', 'situation',
]);

/** Whether the projection asks for a field (`null`: `CustomerRepository.newProjection()`). */
function asks(projection: Customer, name: keyof Customer): boolean {
  return projection[name] !== undefined;
}

/** The documents' projection of a `Customer` projection (the key always); a field the documents do not hold is refused. */
export function customerEntryProjection(projection: Customer | null | undefined): CustomerDocument {
  const p = projection ?? CustomerRepository.newProjection();
  for (const name of Object.keys(p)) {
    if (!ASKABLE.has(name) && p[name as keyof Customer] !== undefined) throw new InvalidRequestException(`the customer list does not read ${name}`);
  }
  for (const name of Object.keys(p.unit ?? {})) {
    if (name !== 'id' && name !== 'name') throw new InvalidRequestException(`the customer list does not read unit.${name}`);
  }
  for (const name of Object.keys(p.referredBy ?? {}))
    if (name !== 'id') throw new InvalidRequestException(`the customer list does not read referredBy.${name}`);
  const out: CustomerDocument = { id: PV.i64 };
  if (asks(p, 'name')) out.name = PV.str;
  if (asks(p, 'cpf')) out.cpf = PV.str;
  if (asks(p, 'phones')) out.phones = [];
  if (asks(p, 'email')) out.email = PV.str;
  if (asks(p, 'cep')) out.cep = PV.str;
  if (asks(p, 'address')) out.address = PV.str;
  if (asks(p, 'referredBy')) out.referredBy = PV.i64;
  if (asks(p, 'marketing')) out.marketing = PV.bool;
  if (asks(p, 'balance') || asks(p, 'situation')) out.balance = PV.i32;
  if (asks(p, 'createdAt')) out.createdAt = PV.str;
  if (asks(p, 'unit')) out.unitId = PV.i64;
  if (p.unit?.name !== undefined) out.unitName = PV.str;
  if (asks(p, 'petCount')) out.petCount = PV.i32;
  if (asks(p, 'situation')) {
    out.createdDay = PV.i32;
    out.activity = [{ day: PV.i32 }];
  }
  return out;
}

/** The bean of a document read with `customerEntryProjection(projection)`; the situation on `day` (`dates.dayNumber`). */
export function customerOfEntry(entry: CustomerDocument, projection: Customer | null | undefined, day: number): Customer {
  const p = projection ?? CustomerRepository.newProjection();
  const customer = new Customer();
  customer.id = entry.id!;
  if (entry.name !== undefined) customer.name = entry.name;
  if (entry.cpf !== undefined) customer.cpf = entry.cpf;
  if (asks(p, 'phones')) customer.phones = (entry.phones ?? []).map((phone) => ({ phone }));
  if (entry.email !== undefined) customer.email = entry.email;
  if (entry.cep !== undefined) customer.cep = entry.cep;
  if (entry.address !== undefined) customer.address = entry.address;
  if (asks(p, 'referredBy') && entry.referredBy !== undefined) customer.referredBy = { id: entry.referredBy };
  if (entry.marketing !== undefined) customer.marketing = entry.marketing;
  if (asks(p, 'balance') && entry.balance !== undefined) customer.balance = entry.balance;
  if (entry.createdAt !== undefined) customer.createdAt = entry.createdAt;
  if (asks(p, 'unit') && entry.unitId !== undefined) {
    customer.unit = { id: entry.unitId, ...(p.unit?.name !== undefined && entry.unitName !== undefined && { name: entry.unitName }) };
  }
  if (asks(p, 'petCount')) customer.petCount = entry.petCount ?? 0;
  if (asks(p, 'situation')) customer.situation = customerSituationOf(entry, day);
  return customer;
}

/** The first day of the window a customer active on `day` has activity in (`INACTIVE_AFTER_DAYS` before it). */
export function activeSince(day: number): number {
  return day - INACTIVE_AFTER_DAYS;
}

/**
 * The situation of a document on `day`: debtor with a negative balance; otherwise active when registered on or after
 * the window's first day, or with an activity day within the window (up to `day`); otherwise inactive.
 */
export function customerSituationOf(entry: CustomerDocument, day: number): CustomerSituation {
  if ((entry.balance ?? 0) < 0) return 'debtor';
  const since = activeSince(day);
  if ((entry.createdDay ?? -Infinity) >= since) return 'active';
  return (entry.activity ?? []).some((a) => a.day !== undefined && a.day >= since && a.day <= day) ? 'active' : 'inactive';
}
