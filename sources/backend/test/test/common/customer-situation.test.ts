/*
 * The customer situation as a repository criterion (`CustomerCriteria.situation` and ordering by it) and the
 * `GET /customers` that uses it, checked against the reference: the situation computed in the service
 * (`customerRows`, with `lastActivity`) for every customer, filtered, sorted (`sortBy`: Portuguese, nulls last, ties
 * broken by id) and paged.
 */
import { describe, expect, it } from 'vitest';
import type { CustomerRow, Page } from 'petshop-shared-api';
import { CustomerCriteria, PetCriteria, text, type PetshopData } from 'petshop-backend-domain';
import { sharedData } from 'petshop-backend-resources';
import { backendOn, newStore, TODAY } from '../support/backends';
import { signedIn, testApi } from '../support/helpers';

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** The core `sortBy` comparison. */
function compare(a: unknown, b: unknown): number {
  const an = a === null || a === undefined || a === '';
  const bn = b === null || b === undefined || b === '';
  if (an || bn) return an === bn ? 0 : an ? 1 : -1;
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b);
  return Number(a) - Number(b);
}

function sorted(rows: readonly CustomerRow[], sort: string): CustomerRow[] {
  const terms = sort.split(',').map((part) => part.split(':') as [keyof CustomerRow, string]);
  return [...rows].sort((x, y) => {
    for (const [field, direction] of terms) {
      const c = compare(x[field], y[field]);
      if (c) return direction === 'desc' ? -c : c;
    }
    return x.id - y.id;
  });
}

async function open() {
  const store = newStore();
  const backend = backendOn(store);
  await backend.ready();
  const data = backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  return { store, data };
}

/** The reference rows: everyone's situation computed in the service. */
async function reference(data: PetshopData): Promise<CustomerRow[]> {
  return sharedData.customerRows(data, await data.customers.list(new CustomerCriteria()), TODAY);
}

describe('customer situation in the repository', () => {
  it('criterion: the same customers as the situation computed in the service', async () => {
    const { data } = await open();
    const rows = await reference(data);
    for (const situation of ['active', 'inactive', 'debtor'] as const) {
      const expected = rows.filter((r) => r.situation === situation).map((r) => r.id);
      expect(expected.length, situation).toBeGreaterThan(5);
      const criteria = new CustomerCriteria().on(TODAY).situation().eq(situation);
      expect(
        (await data.customers.list(criteria)).map((c) => c.id),
        situation,
      ).toEqual(expected);
      expect(await data.customers.count(criteria)).toBe(expected.length);
    }
    const some = rows.slice(0, 300).map((r) => r.id);
    const notActive = await data.customers.list(new CustomerCriteria().on(TODAY).customerId().in(some).situation().ne('active').unitId().eq(2));
    expect(notActive.map((c) => c.id)).toEqual(rows.filter((r) => some.includes(r.id) && r.situation !== 'active' && r.unitId === 2).map((r) => r.id));
  });

  it('order: situation, balance and creation date, ties broken by id', async () => {
    const { data } = await open();
    const rows = await reference(data);
    for (const sort of ['situation:asc', 'situation:desc,balance:asc', 'balance:desc,situation:asc', 'createdAt:desc', 'id:desc']) {
      const criteria = new CustomerCriteria().on(TODAY).withOrderBy(sort);
      expect(
        (await data.customers.list(criteria)).map((c) => c.id),
        sort,
      ).toEqual(sorted(rows, sort).map((r) => r.id));
      expect(
        (await data.customers.fetch(criteria, 100, 25)).map((c) => c.id),
        sort,
      ).toEqual(
        sorted(rows, sort)
          .slice(100, 125)
          .map((r) => r.id),
      );
    }
    await expect(data.customers.list(new CustomerCriteria().withOrderBy('situation:asc'))).rejects.toThrow(/dia de refer/);
    await expect(data.customers.list(new CustomerCriteria().on(TODAY).withOrderBy('name:asc'))).rejects.toThrow(/ordem desconhecida/);
  });

  it('the situation follows the writes (a visit today makes the customer active)', async () => {
    const { data } = await open();
    const inactive = (await data.customers.list(new CustomerCriteria().on(TODAY).situation().eq('inactive').unitId().eq(1)))[0]!;
    const [pet] = await data.pets.list(new PetCriteria().customerId().eq(inactive.id));
    if (!pet) throw new Error('inactive customer without a pet in the seed');
    const active = () => data.customers.count(new CustomerCriteria().on(TODAY).customerId().eq(inactive.id).situation().eq('active'));
    expect(await active()).toBe(0);
    await data.transactions.required(async () => {
      await data.visits.create({
        unitId: 1,
        petId: pet.id,
        serviceIds: [1],
        professionalId: 1,
        start: `${TODAY}T09:00`,
        end: `${TODAY}T09:30`,
        status: 'picked_up',
        notes: '',
        events: [],
      } as never);
      expect(await active()).toBe(1);
    });
    expect(await active()).toBe(1);
  });
});

describe('GET /customers with the situation in the query', () => {
  it('the same pages as the situation computed in the service', async () => {
    const { store, data } = await open();
    const rows = await reference(data);
    const client = await signedIn(testApi(store));
    const cases: { query: string; filter?: (r: CustomerRow) => boolean; sort?: string }[] = [
      { query: '' },
      { query: 'situation=debtor', filter: (r) => r.situation === 'debtor' },
      { query: 'situation=inactive&sort=name:asc&page=2', filter: (r) => r.situation === 'inactive' },
      { query: 'situation=active&unit=2&sort=balance:asc', filter: (r) => r.situation === 'active' && r.unitId === 2, sort: 'balance:asc' },
      { query: 'sort=situation:asc', sort: 'situation:asc' },
      { query: 'sort=situation:desc&page=3&size=50', sort: 'situation:desc' },
      { query: 'sort=situation:asc,name:desc&page=5', sort: 'situation:asc,name:desc' },
      { query: 'sort=createdAt:desc,situation:asc&size=100&page=7', sort: 'createdAt:desc,situation:asc' },
      { query: 'sort=petCount:desc,situation:asc&page=1', sort: 'petCount:desc,situation:asc' },
      { query: 'situation=active&sort=unitName:asc,cpf:desc', filter: (r) => r.situation === 'active', sort: 'unitName:asc,cpf:desc' },
      {
        query: 'q=silva&sort=situation:desc',
        filter: (r) => text.normalize(`${r.name} ${r.cpf} ${r.email} ${r.phones.join(' ')}`).includes('silva'),
        sort: 'situation:desc',
      },
      {
        query: 'q=silva&situation=inactive',
        filter: (r) => r.situation === 'inactive' && text.normalize(`${r.name} ${r.cpf} ${r.email} ${r.phones.join(' ')}`).includes('silva'),
      },
      { query: 'situation=debtor&sort=balance:asc&page=999', filter: (r) => r.situation === 'debtor', sort: 'balance:asc' },
      { query: 'situation=debtor&unit=4&sort=id:asc', filter: (r) => r.situation === 'debtor' && r.unitId === 4, sort: 'id:asc' },
    ];
    for (const { query, filter, sort } of cases) {
      const params = new URLSearchParams(query);
      const size = Number(params.get('size') ?? 25);
      const all = sorted(filter ? rows.filter(filter) : rows, sort ?? 'name:asc');
      const page = Math.min(Number(params.get('page') ?? 0), Math.max(0, Math.ceil(all.length / size) - 1));
      const got = await client.json<Page<CustomerRow>>('GET', `/customers?${query}`);
      expect({ total: got.total, page: got.page, size: got.size }, query).toEqual({ total: all.length, page, size });
      expect(got.items, query).toEqual(all.slice(page * size, page * size + size));
    }
  });
});
