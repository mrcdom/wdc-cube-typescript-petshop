/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e mapeamentos comuns do assunto `customers`, usados por mais de um Resource: achar o tutor (404), ler os
 * campos do cadastro (422/409 com as mensagens de sempre), o dia de hoje e a consulta das ações de lista. O que é
 * de uma ação só fica no Resource dela.
 */
import { CustomerErrors, type Customer, type QueryValue } from 'petshop-api';
import { CustomerCriteria } from '../../data/criteria';
import { invalid } from '../../http';
import type { Caller, Ctx } from '../../route';
import { fail } from '../../rest/resource';
import { isValidCpf, onlyDigits } from '../../util/text';
import { bool, int, str } from '../../validate';

/** O tutor; senão, 404. */
export async function findCustomer(caller: Pick<Caller, 'data'>, id: number): Promise<Customer> {
  const customer = await caller.data.customers.fetchById(id);
  if (!customer) throw fail(CustomerErrors.NotFound, 'notFound.customer');
  return customer;
}

/** O dia de hoje (ISO) no relógio dos dados. */
export const today = (caller: Pick<Caller, 'data'>): string => caller.data.context.now().slice(0, 10);

/**
 * A consulta das ações de lista como a leem os ajudantes de paginação e filtro (`paginate`, `queryId`,
 * `queryChoice`): os valores como texto, o primeiro quando o nome se repete (como antes).
 */
export function queryOf(params: Record<string, QueryValue>): Pick<Ctx, 'query'> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, String(item));
  }
  return { query };
}

/** Valida os campos do tutor; com `current`, os ausentes ficam como estão. */
export async function readCustomer(caller: Caller, body: Record<string, unknown>, current?: Customer): Promise<Omit<Customer, 'id' | 'createdAt' | 'balance'>> {
  const partial = current !== undefined;
  const name = str(body, 'name', { label: 'Nome', min: 3, max: 80, required: !partial }) ?? current!.name;
  let cpf = current?.cpf ?? '';
  if (body['cpf'] !== undefined || !partial) {
    cpf = onlyDigits(str(body, 'cpf', { label: 'CPF' }));
    if (!isValidCpf(cpf)) throw invalid('customers.cpfInvalid');
    const same = new CustomerCriteria().cpf().eq(cpf);
    if (current) same.customerId().ne(current.id);
    if ((await caller.data.customers.count(same)) > 0) throw fail(CustomerErrors.CpfTaken, 'customers.cpfTaken');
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
  const email = str(body, 'email', { label: 'E-mail', required: false, max: 120, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }) ?? current?.email ?? '';
  let cep = current?.cep ?? '';
  if (body['cep'] !== undefined) {
    cep = onlyDigits(str(body, 'cep', { label: 'CEP', required: false }) ?? '');
    if (cep && cep.length !== 8) throw invalid('customers.cepLength');
  }
  const address = str(body, 'address', { label: 'Endereço', required: false, max: 200 }) ?? current?.address ?? '';
  let referredBy = current?.referredBy ?? null;
  if (body['referredBy'] !== undefined) {
    referredBy = body['referredBy'] === null ? null : int(body, 'referredBy', { label: 'Indicado por' });
    if (referredBy !== null && (!(await caller.data.customers.fetchById(referredBy)) || referredBy === current?.id)) throw invalid('customers.referrerMissing');
  }
  const marketing = bool(body, 'marketing', { label: 'Aceita marketing', required: false }) ?? current?.marketing ?? false;
  const unitId = int(body, 'unitId', { label: 'Unidade', required: false }) ?? current?.unitId ?? caller.user.unitIds[0]!;
  if (!(await caller.data.units.fetchById(unitId))) throw invalid('customers.unitMissing');
  return { name, cpf, phones, email, cep, address, referredBy, marketing, unitId };
}
