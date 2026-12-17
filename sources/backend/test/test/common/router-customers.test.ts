/*
 * `GET /customers` and `GET /customers/facets` on every backend (over SQL, or over the search index): the list gives
 * what the service computed over every row (the oracle here: every customer read by key from SQL, the situation
 * computed from the raw visits and sales for the reference day, by `situationFrom`, then filtered, sorted with the
 * Portuguese collation, ties by id, and paged), and the facets count it. Every order field both ways, each filter, the
 * search, orders of several terms, pages past the end, in each language, on two reference days (the API's today): the
 * situation changes with the day, not with the writes.
 */
import { describe, expect, it } from 'vitest';
import type { CustomerFacets, CustomerRow, Page } from 'petshop-shared-api';
import { CUSTOMER_SITUATIONS, CustomerCriteria, dates, fetchAll, PetCriteria, SaleCriteria, situationFrom, VisitCriteria } from 'petshop-backend-domain';
import { sharedData } from 'petshop-backend-business';
import { normalize } from 'petshop-backend-domain/util/text';
import { ProjectionValues } from 'wdc-persistence-domain';
import { backendOn, newStore, TODAY, type Store } from '../support/backends';
import { signedIn, testApi, type Client } from '../support/helpers';

const PV = ProjectionValues.INSTANCE;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** The reference days: the tests' today and 100 days later (visits scheduled ahead count, others fall out). */
const DAYS = [TODAY, dates.addDays(TODAY, 100)];

/** Every customer's row on `day`, from the raw data: the situation by the rule over every visit and paid sale. */
async function reference(store: Store, day: string): Promise<CustomerRow[]> {
  const backend = backendOn(store);
  await backend.ready();
  const repo = backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  const projection = { ...sharedData.customerRecordProjection(), unit: { id: PV.i64, name: PV.str } };
  const customers = await fetchAll(repo.customers, new CustomerCriteria().withProjection(projection));
  const pets = await fetchAll(repo.pets, new PetCriteria().withProjection({ id: PV.i64, customer: { id: PV.i64 } }));
  const owner = new Map(pets.map((p) => [p.id!, p.customer!.id!]));
  const dayNumber = dates.dayNumber(day);
  const last = new Map<number, number>();
  const touch = (customerId: number | undefined | null, at: string) => {
    const d = dates.dayNumber(at);
    if (customerId != null && d <= dayNumber && d > (last.get(customerId) ?? -Infinity)) last.set(customerId, d);
  };
  const visits = await fetchAll(repo.visits, new VisitCriteria().withProjection({ id: PV.i64, pet: { id: PV.i64 }, start: PV.str, status: 'scheduled' }));
  for (const v of visits) if (v.status !== 'cancelled') touch(owner.get(v.pet!.id!), v.start!);
  // prettier-ignore
  const paid = await fetchAll(repo.sales, new SaleCriteria()
    .status().eq('paid')
    .withProjection({ id: PV.i64, customer: { id: PV.i64 }, at: PV.str }));
  for (const s of paid) touch(s.customer?.id, s.at!);
  const petCount = new Map<number, number>();
  for (const customerId of owner.values()) petCount.set(customerId, (petCount.get(customerId) ?? 0) + 1);
  return customers.map((c) => ({
    ...sharedData.customerOf(c),
    petCount: petCount.get(c.id!) ?? 0,
    situation: situationFrom(c.balance!, last.get(c.id!), dayNumber, dates.dayNumber(c.createdAt!)),
    unitName: c.unit?.name ?? '',
  }));
}

type Sort = [keyof CustomerRow, boolean][];

/** The list as the service computes it: filtered, sorted (texts in the collation, empty last), ties by id, paged. */
function expected(all: readonly CustomerRow[], keep: (r: CustomerRow) => boolean, sort: Sort, page = 0, size = 25) {
  const value = (v: unknown) => (v === '' ? null : v);
  const compare = (a: CustomerRow, b: CustomerRow) => {
    for (const [field, desc] of sort) {
      const x = value(a[field]);
      const y = value(b[field]);
      let c: number;
      if (x == null || y == null) c = x == null && y == null ? 0 : x == null ? 1 : -1;
      else c = typeof x === 'string' ? collator.compare(x, y as string) : Number(x) - Number(y);
      if (c) return desc ? -c : c;
    }
    return a.id - b.id;
  };
  const rows = all.filter(keep).sort(compare);
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const effective = Math.min(page, last);
  return { items: rows.slice(effective * size, effective * size + size).map((r) => r.id), total: rows.length, page: effective };
}

/** Each word in the name, the CPF, the e-mail or a phone, accents and case aside. */
const words = (q: string) => (r: CustomerRow) => {
  const texts = [r.name, r.cpf, r.email, ...r.phones].map(normalize);
  return normalize(q)
    .split(' ')
    .filter(Boolean)
    .every((w) => texts.some((t) => t.includes(w)));
};

async function page(client: Client, query: string, lang = 'pt-BR') {
  const response = await client.call('GET', `/customers?${query}`, undefined, { headers: { 'Accept-Language': lang } });
  expect(response.status, query).toBe(200);
  const body = (await response.json()) as Page<CustomerRow>;
  return { items: body.items.map((r) => r.id), total: body.total, page: body.page };
}

/** A client of an API whose today is `day`, over the store. */
function clientOn(store: Store, day: string): Promise<Client> {
  return signedIn(testApi(store, { today: () => day, now: () => `${day}T11:30` }));
}

describe('GET /customers: filters, order and page over the list (SQL or the index)', () => {
  it('every order field, both ways, on two reference days; the situation follows the day', async () => {
    const store = newStore();
    const situations: Record<string, number>[] = [];
    for (const day of DAYS) {
      const all = await reference(store, day);
      const client = await clientOn(store, day);
      const fields = ['id', 'name', 'cpf', 'createdAt', 'balance', 'petCount', 'unitName', 'situation'] as const;
      for (const field of fields) {
        for (const desc of [false, true]) {
          const query = `sort=${field}:${desc ? 'desc' : 'asc'}&size=100&page=7`;
          expect(await page(client, query), `${day} ${query}`).toEqual(expected(all, () => true, [[field, desc]], 7, 100));
        }
      }
      // the rows of a page carry the situation of the day
      const body = await client.json<Page<CustomerRow>>('GET', '/customers?sort=id:asc&size=100&page=3');
      const byId = new Map(all.map((r) => [r.id, r]));
      expect(body.items.map((r) => [r.id, r.situation, r.petCount, r.unitName])).toEqual(
        body.items.map((r) => [r.id, byId.get(r.id)!.situation, byId.get(r.id)!.petCount, byId.get(r.id)!.unitName]),
      );
      situations.push(Object.fromEntries(CUSTOMER_SITUATIONS.map((s) => [s, all.filter((r) => r.situation === s).length])));
    }
    // the days differ: the same data, other situations
    expect(situations[0]).not.toEqual(situations[1]);
  });

  it('each filter alone and combined, the search, several terms, pages past the end', async () => {
    const store = newStore();
    for (const day of DAYS) {
      const all = await reference(store, day);
      const client = await clientOn(store, day);
      const sample = all[123]!;
      const cpfPart = sample.cpf.slice(3, 8);
      const phonePart = sample.phones[0]!.slice(-5);
      const emailPart = sample.email.split('@')[0]!.slice(0, 5);
      const byName: Sort = [['name', false]];
      const cases: [string, (r: CustomerRow) => boolean, Sort, number?, number?][] = [
        ['', () => true, byName],
        ...CUSTOMER_SITUATIONS.map((s): [string, (r: CustomerRow) => boolean, Sort] => [`situation=${s}`, (r) => r.situation === s, byName]),
        ['unit=2&sort=balance:desc', (r) => r.unitId === 2, [['balance', true]]],
        ['q=silva', words('silva'), byName],
        [`q=${cpfPart}`, words(cpfPart), byName],
        [`q=${phonePart}`, words(phonePart), byName],
        [`q=${encodeURIComponent(emailPart)}`, words(emailPart), byName],
        ['q=MARIA%20s&situation=active&sort=petCount:desc', (r) => words('MARIA s')(r) && r.situation === 'active', [['petCount', true]]],
        ['unit=1&situation=inactive&sort=cpf:asc&page=2', (r) => r.unitId === 1 && r.situation === 'inactive', [['cpf', false]], 2],
        [
          'sort=situation:desc,name:asc&page=40',
          () => true,
          [
            ['situation', true],
            ['name', false],
          ],
          40,
        ],
        [
          'sort=unitName:asc,petCount:desc,name:asc&size=50&page=11',
          () => true,
          [
            ['unitName', false],
            ['petCount', true],
            ['name', false],
          ],
          11,
          50,
        ],
        [
          'sort=petCount:desc,situation:asc&size=100&page=2',
          () => true,
          [
            ['petCount', true],
            ['situation', false],
          ],
          2,
          100,
        ],
        ['sort=createdAt:desc&size=50&page=999', () => true, [['createdAt', true]], 999, 50],
        ['q=zzzzqqqq', () => false, byName],
      ];
      for (const [query, keep, sort, at = 0, size = 25] of cases) {
        expect(await page(client, query), `${day} ${query}`).toEqual(expected(all, keep, sort, at, size));
      }
    }
  });

  it('the same in each language (no text of a customer is translated)', async () => {
    const store = newStore();
    const all = await reference(store, TODAY);
    const client = await clientOn(store, TODAY);
    for (const lang of ['en-US', 'it-IT']) {
      for (const query of ['sort=name:asc&page=5', 'sort=unitName:desc&size=50&page=3', 'situation=debtor&sort=situation:asc', 'q=silva&sort=cpf:desc']) {
        const params = new URLSearchParams(query);
        const [field, direction] = (params.get('sort') ?? 'name:asc').split(':') as [keyof CustomerRow, string];
        const situation = params.get('situation');
        const q = params.get('q');
        const keep = (r: CustomerRow) => (!situation || r.situation === situation) && (!q || words(q)(r));
        const at = Number(params.get('page') ?? 0);
        const size = Number(params.get('size') ?? 25);
        expect(await page(client, query, lang), `${lang} ${query}`).toEqual(expected(all, keep, [[field, direction === 'desc']], at, size));
      }
    }
  });

  it('the facets: each situation (on the day) and each unit, each without its own filter', async () => {
    const store = newStore();
    for (const day of DAYS) {
      const all = await reference(store, day);
      const client = await clientOn(store, day);
      const units = await client.json<{ id: number; name: string }[]>('GET', '/units');
      for (const [query, situation, unit, q] of [
        ['', undefined, undefined, undefined],
        ['situation=active', 'active', undefined, undefined],
        ['unit=2', undefined, 2, undefined],
        ['q=silva&situation=inactive&unit=1', 'inactive', 1, 'silva'],
        ['q=zzzzqqqq', undefined, undefined, 'zzzzqqqq'],
      ] as const) {
        const keep = (f: { situation?: string | undefined; unit?: number | undefined }) => (r: CustomerRow) =>
          (!f.situation || r.situation === f.situation) && (f.unit === undefined || r.unitId === f.unit) && (!q || words(q)(r));
        const facets = await client.json<CustomerFacets>('GET', `/customers/facets?${query}`);
        const count = (f: { situation?: string | undefined; unit?: number | undefined }) => all.filter(keep(f)).length;
        const sortedUnits = [...units].sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id);
        expect(facets, `${day} ${query}`).toEqual({
          total: count({ situation, unit }),
          situations: CUSTOMER_SITUATIONS.map((s) => ({ situation: s, count: count({ situation: s, unit }) })),
          units: sortedUnits.map((u) => ({ id: u.id, name: u.name, count: count({ situation, unit: u.id }) })),
        });
      }
    }
  });
});
