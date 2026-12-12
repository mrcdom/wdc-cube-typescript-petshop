/*
 * The customer situation as a repository criterion (`CustomerCriteria.situation` and ordering by it) and the
 * `GET /customers` that uses it, checked against the reference: the situation computed in the service
 * (`customerRows`, with `lastActivity`) for every customer, filtered, sorted (`sortBy`: Portuguese, nulls last, ties
 * broken by id) and paged.
 */
import { describe, expect, it } from 'vitest';
import type { CustomerRow, Page } from 'petshop-shared-api';
import { CustomerCriteria, dates, fetchAll, PetCriteria, SaleCriteria, situationFrom, text, VisitCriteria, type PetshopRepo } from 'petshop-backend-domain';
import { sharedData } from 'petshop-backend-business';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;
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
  const repo = backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  return { store, repo };
}

/** The reference rows: everyone's situation computed in the service. */
/**
 * The reference rows, computed here from the raw data (the situation rule over every visit and paid sale, the pet
 * count over every pet), independently of the repositories' situation and pet count.
 */
async function reference(repo: PetshopRepo): Promise<CustomerRow[]> {
  const projection = { ...sharedData.customerRecordProjection(), unit: { id: PV.i64, name: PV.str } };
  const customers = await fetchAll(repo.customers, new CustomerCriteria().withProjection(projection));
  const pets = await fetchAll(repo.pets, new PetCriteria().withProjection({ id: PV.i64, customer: { id: PV.i64 } }));
  const owner = new Map(pets.map((p) => [p.id!, p.customer!.id!]));
  const todayDay = dates.dayNumber(TODAY);
  const last = new Map<number, number>();
  const touch = (customerId: number | undefined | null, at: string) => {
    const day = dates.dayNumber(at);
    if (customerId != null && day <= todayDay && day > (last.get(customerId) ?? -Infinity)) last.set(customerId, day);
  };
  const visits = await fetchAll(repo.visits, new VisitCriteria().withProjection({ id: PV.i64, pet: { id: PV.i64 }, start: PV.str, status: 'scheduled' }));
  for (const v of visits) if (v.status !== 'cancelled') touch(owner.get(v.pet!.id!), v.start!);
  const paid = new SaleCriteria()
    .status()
    .eq('paid')
    .withProjection({ id: PV.i64, customer: { id: PV.i64 }, at: PV.str });
  for (const s of await fetchAll(repo.sales, paid)) touch(s.customer?.id, s.at!);
  const petCount = new Map<number, number>();
  for (const customerId of owner.values()) petCount.set(customerId, (petCount.get(customerId) ?? 0) + 1);
  return customers.map((c) => ({
    ...sharedData.customerOf(c),
    petCount: petCount.get(c.id!) ?? 0,
    situation: situationFrom(c.balance!, last.get(c.id!), todayDay, dates.dayNumber(c.createdAt!)),
    unitName: c.unit?.name ?? '',
  }));
}

describe('customer situation in the repository', () => {
  it('criterion: the same customers as the situation computed in the service', async () => {
    const { repo } = await open();
    const rows = await reference(repo);
    for (const situation of ['active', 'inactive', 'debtor'] as const) {
      const expected = rows.filter((r) => r.situation === situation).map((r) => r.id);
      expect(expected.length, situation).toBeGreaterThan(5);
      const criteria = new CustomerCriteria().on(TODAY).situation().eq(situation);
      expect(
        (await fetchAll(repo.customers, criteria)).map((c) => c.id),
        situation,
      ).toEqual(expected);
      expect(await repo.customers.count(criteria)).toBe(expected.length);
    }
    const some = rows.slice(0, 300).map((r) => r.id);
    const notActive = await fetchAll(repo.customers, new CustomerCriteria().on(TODAY).customerId().in(some).situation().ne('active').unitId().eq(2));
    expect(notActive.map((c) => c.id)).toEqual(rows.filter((r) => some.includes(r.id) && r.situation !== 'active' && r.unitId === 2).map((r) => r.id));
  });

  it('order: situation, balance and creation date, ties broken by id', async () => {
    const { repo } = await open();
    const rows = await reference(repo);
    for (const sort of ['situation:asc', 'situation:desc,balance:asc', 'balance:desc,situation:asc', 'createdAt:desc', 'id:desc']) {
      const criteria = new CustomerCriteria().on(TODAY).withOrderBy(sort);
      expect(
        (await fetchAll(repo.customers, criteria)).map((c) => c.id),
        sort,
      ).toEqual(sorted(rows, sort).map((r) => r.id));
      expect(
        (await repo.customers.fetch(criteria, 100, 25)).map((c) => c.id),
        sort,
      ).toEqual(
        sorted(rows, sort)
          .slice(100, 125)
          .map((r) => r.id),
      );
    }
    await expect(repo.customers.fetch(new CustomerCriteria().withOrderBy('situation:asc'), 0, 10)).rejects.toThrow(/reference day/);
    await expect(repo.customers.fetch(new CustomerCriteria().on(TODAY).withOrderBy('name:asc'), 0, 10)).rejects.toThrow(/unknown order/);
  });

  it('the situation follows the writes (a visit today makes the customer active)', async () => {
    const { repo } = await open();
    const inactive = (await repo.customers.fetch(new CustomerCriteria().on(TODAY).situation().eq('inactive').unitId().eq(1), 0, 1))[0]!;
    const [pet] = await repo.pets.fetch(new PetCriteria().customerId().eq(inactive.id!), 0, 1);
    if (!pet) throw new Error('inactive customer without a pet in the seed');
    const active = () => repo.customers.count(new CustomerCriteria().on(TODAY).customerId().eq(inactive.id!).situation().eq('active'));
    expect(await active()).toBe(0);
    await repo.transactions.required(async () => {
      await repo.visits.insert({
        unit: { id: 1 },
        pet: { id: pet.id! },
        services: [{ service: { id: 1 } }],
        professional: { id: 1 },
        start: `${TODAY}T09:00`,
        end: `${TODAY}T09:30`,
        status: 'picked_up',
        notes: '',
        events: [],
      });
      expect(await active()).toBe(1);
    });
    expect(await active()).toBe(1);
  });
});

describe('GET /customers with the situation in the query', () => {
  it('the same pages as the situation computed in the service', async () => {
    const { store, repo } = await open();
    const rows = await reference(repo);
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
