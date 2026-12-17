/*
 * `GET /pets` and `GET /pets/facets` on every backend (over SQL, or over the search index): the list gives what the
 * service computed over every row (the oracle here: every pet read by key from SQL in the language, then filtered,
 * sorted with the Portuguese collation, ties by id, and paged), and the facets count it. Every order field both ways,
 * each filter, the search (the species' and the breed's names as each language reads them), orders of several terms,
 * pages past the end, in each language.
 */
import { describe, expect, it } from 'vitest';
import { SIZES, type Page, type PetFacets, type PetRow } from 'petshop-shared-api';
import { fetchAll, PetCriteria, SpeciesCriteria, type Locale } from 'petshop-backend-domain';
import { normalize } from 'petshop-backend-domain/util/text';
import { ProjectionValues } from 'wdc-persistence-domain';
import { backendOn, newStore, TODAY, type Store } from '../support/backends';
import { signedIn, testApi, type Client } from '../support/helpers';

const PV = ProjectionValues.INSTANCE;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** What the list orders and filters by. */
type Line = Pick<PetRow, 'id' | 'name' | 'customerId' | 'customerName' | 'speciesId' | 'speciesName' | 'breedName' | 'birth' | 'size'> & { sizeRank: number };

/** Every pet as the list reads it in the language, from SQL; and the species in the language. */
async function reference(store: Store, locale: Locale): Promise<{ all: Line[]; species: { id: string; name: string }[] }> {
  const backend = backendOn(store);
  await backend.ready();
  const repo = backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  // prettier-ignore
  const pets = await fetchAll(repo.pets, new PetCriteria()
    .withProjection({
      id:       PV.i64,
      name:     PV.str,
      size:     'M',
      birth:    PV.str,
      customer: { id: PV.i64, name: PV.str },
      species:  { id: PV.str, name: PV.str },
      breed:    { id: PV.i64, name: PV.str },
    }));
  const all = pets.map((p) => ({
    id: p.id!,
    name: p.name ?? '',
    customerId: p.customer!.id!,
    customerName: p.customer?.name ?? '',
    speciesId: p.species!.id!,
    speciesName: p.species?.name ?? '',
    breedName: p.breed?.id ? (p.breed.name ?? '') : '',
    birth: p.birth ?? null,
    size: p.size!,
    sizeRank: SIZES.indexOf(p.size!),
  }));
  const species = (await fetchAll(repo.species, new SpeciesCriteria().withProjection({ id: PV.str, name: PV.str }))).map((s) => ({
    id: s.id!,
    name: s.name ?? '',
  }));
  return { all, species };
}

type Sort = [keyof Line, boolean][];

/** The list as the service computes it: filtered, sorted (texts in the collation, empty last), ties by id, paged. */
function expected(all: readonly Line[], keep: (r: Line) => boolean, sort: Sort, page = 0, size = 25) {
  const value = (v: unknown) => (v === '' ? null : v);
  const compare = (a: Line, b: Line) => {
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

/** Each word in the pet's, the customer's, the species' or the breed's name, accents and case aside. */
const words = (q: string) => (r: Line) => {
  const texts = [r.name, r.customerName, r.speciesName, r.breedName].map(normalize);
  return normalize(q)
    .split(' ')
    .filter(Boolean)
    .every((w) => texts.some((t) => t.includes(w)));
};

/** The API's field of the list's order (`size` orders by the position in `SIZES`). */
const SORTED: Record<string, keyof Line> = { size: 'sizeRank' };

async function page(client: Client, query: string, lang: string) {
  const response = await client.call('GET', `/pets?${query}`, undefined, { headers: { 'Accept-Language': lang } });
  expect(response.status, query).toBe(200);
  const body = (await response.json()) as Page<PetRow>;
  return { items: body.items.map((r) => r.id), total: body.total, page: body.page };
}

describe('GET /pets: filters, order and page over the list (SQL or the index)', () => {
  it('every order field, both ways, in each language', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store));
    for (const lang of ['pt-BR', 'en-US', 'it-IT'] as const) {
      const { all } = await reference(store, lang);
      for (const field of ['id', 'name', 'customerName', 'speciesName', 'breedName', 'birth', 'size'] as const) {
        for (const desc of [false, true]) {
          const query = `sort=${field}:${desc ? 'desc' : 'asc'}&size=100&page=30`;
          expect(await page(client, query, lang), `${lang} ${query}`).toEqual(expected(all, () => true, [[SORTED[field] ?? field, desc]], 30, 100));
        }
      }
    }
  });

  it('each filter alone and combined, the search in the language, several terms, pages past the end', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store));
    for (const [lang, speciesWord] of [
      ['pt-BR', 'gato'],
      ['en-US', 'cat'],
      ['it-IT', 'gatto'],
    ] as const) {
      const { all } = await reference(store, lang);
      const breedWord = all.find((r) => r.breedName.length > 6)!.breedName.split(' ')[0]!;
      const byName: Sort = [['name', false]];
      const cases: [string, (r: Line) => boolean, Sort, number?, number?][] = [
        ['', () => true, byName],
        ['species=cat', (r) => r.speciesId === 'cat', byName],
        ['animalSize=L&sort=birth:desc', (r) => r.size === 'L', [['birth', true]]],
        ['customer=5', (r) => r.customerId === 5, byName],
        [`q=${speciesWord}`, words(speciesWord), byName],
        [`q=${encodeURIComponent(breedWord)}&sort=customerName:asc`, words(breedWord), [['customerName', false]]],
        ['q=silva%20a&species=dog&animalSize=M', (r) => words('silva a')(r) && r.speciesId === 'dog' && r.size === 'M', byName],
        [
          'sort=speciesName:asc,birth:desc&size=50&page=9',
          () => true,
          [
            ['speciesName', false],
            ['birth', true],
          ],
          9,
          50,
        ],
        [
          'sort=size:desc,customerName:asc,name:desc&page=20',
          () => true,
          [
            ['sizeRank', true],
            ['customerName', false],
            ['name', true],
          ],
          20,
        ],
        ['sort=breedName:desc&size=100&page=999', () => true, [['breedName', true]], 999, 100],
        ['q=zzzzqqqq', () => false, byName],
      ];
      for (const [query, keep, sort, at = 0, size = 25] of cases) {
        expect(await page(client, query, lang), `${lang} ${query}`).toEqual(expected(all, keep, sort, at, size));
      }
    }
  });

  it('the facets: each species (by its name in the language) and each size, each without its own filter', async () => {
    const store = newStore();
    const client = await signedIn(testApi(store));
    for (const [lang, q] of [
      ['pt-BR', 'silva'],
      ['en-US', 'cat'],
      ['it-IT', 'cane'],
    ] as const) {
      const { all, species } = await reference(store, lang);
      const sortedSpecies = [...species].sort((a, b) => collator.compare(a.name, b.name) || collator.compare(a.id, b.id));
      for (const [query, f] of [
        ['', {}],
        ['species=dog', { species: 'dog' }],
        ['animalSize=S&customer=7', { size: 'S', customer: 7 }],
        [`q=${q}&species=cat`, { q, species: 'cat' }],
      ] as const) {
        const filters = f as { species?: string; size?: string; customer?: number; q?: string };
        const keep = (g: typeof filters) => (r: Line) =>
          (!g.species || r.speciesId === g.species) &&
          (!g.size || r.size === g.size) &&
          (g.customer === undefined || r.customerId === g.customer) &&
          (!g.q || words(g.q)(r));
        const count = (g: typeof filters) => all.filter(keep(g)).length;
        const response = await client.call('GET', `/pets/facets?${query}`, undefined, { headers: { 'Accept-Language': lang } });
        expect(response.status).toBe(200);
        expect((await response.json()) as PetFacets, `${lang} ${query}`).toEqual({
          total: count(filters),
          species: sortedSpecies.map((s) => ({ id: s.id, count: count({ ...filters, species: s.id }) })),
          sizes: SIZES.map((size) => ({ size, count: count({ ...filters, size }) })),
        });
      }
    }
  });
});
