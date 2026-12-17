/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `customers` subject, used by more than one implementation: finding the customer (404),
 * reading the record fields (422/409 with the usual messages), today's date and the query of the list actions. What
 * belongs to a single action stays in its implementation.
 */
import { CustomerErrors, type Customer } from 'petshop-shared-api';
import { CustomerCriteria, type Customer as CustomerBean } from 'petshop-backend-domain';
import { invalid } from '../../http';
import type { Caller } from '../../rest/params';
import { fail } from '../../rest/resource';
import { isValidCpf, onlyDigits } from 'petshop-backend-domain/util/text';
import { bool, int, str } from '../../validate';
import { customerRecordProjection } from '../shared-data';

/** The customer, with the projection (default: the API record's fields); otherwise, 404. */
export async function findCustomer(caller: Pick<Caller, 'repo'>, id: number, projection: CustomerBean = customerRecordProjection()): Promise<CustomerBean> {
  // prettier-ignore
  const customer = await caller.repo.customers.fetchById(id, projection);
  if (!customer) throw fail(CustomerErrors.NotFound, 'notFound.customer');
  return customer;
}

/** Today's date (ISO) by the data clock. */
export const today = (caller: Pick<Caller, 'repo'>): string => caller.repo.context.now().slice(0, 10);

/** Validates the customer fields; with `current`, absent ones stay as they are. */
export async function readCustomer(caller: Caller, body: Record<string, unknown>, current?: Customer): Promise<Omit<Customer, 'id' | 'createdAt' | 'balance'>> {
  const partial = current !== undefined;
  const name = str(body, 'name', { label: 'name', min: 3, max: 80, required: !partial }) ?? current!.name;
  let cpf = current?.cpf ?? '';
  if (body['cpf'] !== undefined || !partial) {
    cpf = onlyDigits(str(body, 'cpf', { label: 'cpf' }));
    if (!isValidCpf(cpf)) throw invalid('customers.cpfInvalid');
    // prettier-ignore
    const same = await caller.repo.customers.count(new CustomerCriteria()
      .cpf().eq(cpf)
      .customerId().ne(current?.id));
    if (same > 0) throw fail(CustomerErrors.CpfTaken, 'customers.cpfTaken');
  }
  let phones = current?.phones ?? [];
  if (body['phones'] !== undefined || !partial) {
    if (!Array.isArray(body['phones']) || !body['phones'].length) throw invalid('customers.phoneRequired');
    phones = body['phones'].map((p) => {
      const digits = onlyDigits(String(p));
      if (digits.length < 10 || digits.length > 11) throw invalid('customers.phoneInvalid', { phone: String(p) });
      return digits;
    });
  }
  const email = str(body, 'email', { label: 'email', required: false, max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }) ?? current?.email ?? '';
  let cep = current?.cep ?? '';
  if (body['cep'] !== undefined) {
    cep = onlyDigits(str(body, 'cep', { label: 'cep', required: false }) ?? '');
    if (cep && cep.length !== 8) throw invalid('customers.cepLength');
  }
  const address = str(body, 'address', { label: 'address', required: false, max: 200 }) ?? current?.address ?? '';
  let referredBy = current?.referredBy ?? null;
  if (body['referredBy'] !== undefined) {
    referredBy = body['referredBy'] === null ? null : int(body, 'referredBy', { label: 'referredBy' });
    // prettier-ignore
    if (referredBy !== null && (!(await caller.repo.customers.fetchById(referredBy)) || referredBy === current?.id)) throw invalid('customers.referrerMissing');
  }
  const marketing = bool(body, 'marketing', { label: 'acceptsMarketing', required: false }) ?? current?.marketing ?? false;
  const unitId = int(body, 'unitId', { label: 'unit', required: false }) ?? current?.unitId ?? caller.user.unitIds[0]!;
  // prettier-ignore
  if (!(await caller.repo.units.fetchById(unitId))) throw invalid('customers.unitMissing');

  return { name, cpf, phones, email, cep, address, referredBy, marketing, unitId };
}
