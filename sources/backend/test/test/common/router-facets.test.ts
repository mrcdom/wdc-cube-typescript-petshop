/*
 * `GET /products/facets` and `GET /products/suggest`: the counts of the list's panel and the search box's suggestions,
 * read from the list's repository (SQL, or the index), against the same computed here over every row of the list (the
 * oracle): each facet without its own filter, the stock of a unit or of every unit, the search and the suggestions in
 * each language; a suggestion chosen (the exact name or SKU) gives the list and the facets its count.
 */
import { describe, expect, it } from 'vitest';
import { PRICE_BUCKETS, STOCK_FILTERS, type Page, type ProductFacets, type ProductRow, type ProductSuggestion } from 'petshop-shared-api';
import { normalize } from 'petshop-backend-domain/util/text';
import { Words } from 'wdc-persistence-domain';
import { signedIn, type Client } from '../support/helpers';

/** The list's filters, as the query carries them. */
interface Filters {
  unit?: number;
  category?: number;
  tags?: string[];
  /** In cents. */
  price?: { min: number; max: number };
  stock?: (typeof STOCK_FILTERS)[number];
  active?: boolean;
  supplier?: number;
  q?: string;
  /** The exact name, as it reads in the language. */
  name?: string;
  /** The exact SKU. */
  sku?: string;
}

type Facet = 'category' | 'tags' | 'price' | 'stock';

/** Every row of the list (in a language, of a unit or of every unit), by key. */
async function everyRow(client: Client, lang: string, unit?: number): Promise<ProductRow[]> {
  const rows: ProductRow[] = [];
  for (let page = 0; ; page++) {
    const response = await client.call('GET', `/products?size=100&sort=id:asc&page=${page}${unit ? `&unit=${unit}` : ''}`, undefined, {
      headers: { 'Accept-Language': lang },
    });
    const body = (await response.json()) as Page<ProductRow>;
    rows.push(...body.items);
    if (rows.length >= body.total) return rows;
  }
}

/** The query of the filters. */
function queryOf(f: Filters): string {
  const params = new URLSearchParams();
  if (f.unit !== undefined) params.set('unit', String(f.unit));
  if (f.category !== undefined) params.set('category', String(f.category));
  if (f.tags?.length) params.set('tags', f.tags.join(','));
  if (f.price) params.set('price', `${f.price.min / 100}..${f.price.max / 100}`);
  if (f.stock) params.set('stock', f.stock);
  if (f.active !== undefined) params.set('active', f.active ? '1' : '0');
  if (f.supplier !== undefined) params.set('supplier', String(f.supplier));
  if (f.q) params.set('q', f.q);
  if (f.name) params.set('name', f.name);
  if (f.sku) params.set('sku', f.sku);
  return params.toString();
}

/** The oracle's filters over a row; `except` leaves one facet's filter out. */
function keeper(f: Filters, descendants: (id: number) => Set<number>, except?: Facet) {
  const within = f.category === undefined ? undefined : descendants(f.category);
  const words = normalize(f.q ?? '')
    .split(' ')
    .filter(Boolean);
  return (r: ProductRow) =>
    (except === 'category' || within === undefined || within.has(r.categoryId)) &&
    (except === 'tags' || (f.tags ?? []).every((tag) => r.tags.includes(tag))) &&
    (except === 'price' || f.price === undefined || (r.price >= f.price.min && r.price <= f.price.max)) &&
    (except === 'stock' || f.stock === undefined || (f.stock === 'alert' ? r.stockStatus !== 'ok' : r.stockStatus === f.stock)) &&
    (f.active === undefined || r.active === f.active) &&
    (f.supplier === undefined || r.supplierId === f.supplier) &&
    (f.name === undefined || r.name === f.name) &&
    (f.sku === undefined || r.sku === f.sku) &&
    words.every((w) => normalize(`${r.name} ${r.sku} ${r.ean} ${r.categoryName}`).includes(w));
}

/** The facets computed over every row. */
function expectedFacets(rows: readonly ProductRow[], f: Filters, descendants: (id: number) => Set<number>): ProductFacets {
  const count = <K>(of: readonly ProductRow[], keys: (r: ProductRow) => K[]) => {
    const map = new Map<K, number>();
    for (const r of of) for (const key of keys(r)) map.set(key, (map.get(key) ?? 0) + 1);
    return map;
  };
  const without = (facet: Facet) => rows.filter(keeper(f, descendants, facet));
  const categories = count(without('category'), (r) => [r.categoryId]);
  const tags = count(without('tags'), (r) => r.tags);
  const byStock = without('stock');
  const byPrice = without('price');
  return {
    total: rows.filter(keeper(f, descendants)).length,
    categories: [...categories].sort(([a], [b]) => a - b).map(([id, n]) => ({ id, count: n })),
    tags: [...tags].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([tag, n]) => ({ tag, count: n })),
    stock: STOCK_FILTERS.map((status) => ({
      status,
      count: byStock.filter((r) => (status === 'alert' ? r.stockStatus !== 'ok' : r.stockStatus === status)).length,
    })),
    prices: PRICE_BUCKETS.map((b) => ({ ...b, count: byPrice.filter((r) => r.price >= b.min && r.price <= b.max).length })),
  };
}

/** 0 the text itself, 1 starts with it, 2 has it, 3 does not (both folded): the domain's rule. */
function rankOf(value: string, asked: string): number {
  const folded = Words.fold(value);
  if (folded === asked) return 0;
  const at = folded.indexOf(asked);
  return at === 0 ? 1 : at > 0 ? 2 : 3;
}

/** The values of a field that have the text, by rank and then folded text, cut to 8. */
function domainOf(rows: readonly ProductRow[], value: (r: ProductRow) => string, asked: string) {
  const counts = new Map<string, number>();
  for (const r of rows) if (value(r)) counts.set(value(r), (counts.get(value(r)) ?? 0) + 1);
  const byText = (a: string, b: string) => {
    const fa = Words.fold(a);
    const fb = Words.fold(b);
    return fa !== fb ? (fa < fb ? -1 : 1) : a === b ? 0 : a < b ? -1 : 1;
  };
  return [...counts]
    .map(([v, n]) => ({ v, n, rank: rankOf(v, asked) }))
    .filter((e) => e.rank < 3)
    .sort((a, b) => a.rank - b.rank || byText(a.v, b.v))
    .slice(0, 8);
}

/** The suggestions computed over every row: names, then SKUs, merged by "starts with" / "has it", cut to 8. */
function expectedSuggestions(rows: readonly ProductRow[], f: Filters, q: string, descendants: (id: number) => Set<number>): ProductSuggestion[] {
  const asked = Words.fold(q.trim());
  const keep = keeper({ ...f, q: undefined }, descendants);
  const pool = rows.filter(keep);
  const all = [
    ...domainOf(pool, (r) => r.name, asked).map((e) => ({ kind: 'name' as const, value: e.v, count: e.n })),
    ...domainOf(pool, (r) => r.sku, asked).map((e) => ({ kind: 'sku' as const, value: e.v, count: e.n })),
  ];
  const starts = (s: ProductSuggestion) => (Words.fold(s.value).startsWith(asked) ? 0 : 1);
  return all
    .map((s, i) => ({ s, i }))
    .sort((a, b) => starts(a.s) - starts(b.s) || a.i - b.i)
    .slice(0, 8)
    .map((e) => e.s);
}

async function descendantsOf(client: Client): Promise<(id: number) => Set<number>> {
  const categories = await client.json<{ id: number; parentId: number | null }[]>('GET', '/categories');
  return (root: number) => {
    const set = new Set([root]);
    for (let grew = true; grew;) {
      grew = false;
      for (const c of categories) {
        if (c.parentId === null || !set.has(c.parentId) || set.has(c.id)) continue;
        set.add(c.id);
        grew = true;
      }
    }
    return set;
  };
}

async function get<T>(client: Client, path: string, lang: string): Promise<T> {
  const response = await client.call('GET', path, undefined, { headers: { 'Accept-Language': lang } });
  expect(response.status, path).toBe(200);
  return (await response.json()) as T;
}

describe('GET /products/facets: each facet without its own filter', () => {
  it('against the counts computed over every row, of every unit or of one, in each language', async () => {
    const client = await signedIn();
    const descendants = await descendantsOf(client);
    const rows = new Map<string, ProductRow[]>();
    const rowsOf = async (lang: string, unit?: number) => {
      const key = `${lang}:${unit ?? ''}`;
      if (!rows.has(key)) rows.set(key, await everyRow(client, lang, unit));
      return rows.get(key)!;
    };
    const cases: [string, Filters][] = [
      ['pt-BR', {}],
      ['pt-BR', { category: 1, tags: ['caes'], price: { min: 1000, max: 10000 }, stock: 'low', unit: 2 }],
      ['pt-BR', { q: 'racao', stock: 'alert' }],
      ['pt-BR', { supplier: 3, price: PRICE_BUCKETS[2]! }],
      ['pt-BR', { active: false, unit: 2 }],
      ['pt-BR', { tags: ['caes', 'premium'], stock: 'out_of_stock', unit: 1, category: 1 }],
      ['en-US', { q: 'food dog', unit: 1 }],
      ['it-IT', { q: 'crocchette', tags: ['caes'], stock: 'ok' }],
    ];
    for (const [lang, filters] of cases) {
      const all = await rowsOf(lang, filters.unit);
      const facets = await get<ProductFacets>(client, `/products/facets?${queryOf(filters)}`, lang);
      const what = `${lang} ${queryOf(filters)}`;
      expect(facets, what).toEqual(expectedFacets(all, filters, descendants));
      // the total is the list's
      const page = await get<Page<ProductRow>>(client, `/products?${queryOf(filters)}`, lang);
      expect(facets.total, what).toBe(page.total);
    }
  });

  it('a malformed price range is refused as by the list', async () => {
    const client = await signedIn();
    const response = await client.call('GET', '/products/facets?price=50..10');
    expect(response.status).toBe(400);
    expect(((await response.json()) as { reason: string }).reason).toBe('catalog.price_range');
  });
});

describe('GET /products/suggest: names and SKUs that have the text', () => {
  it('against the suggestions computed over every row, in each language and under the filters', async () => {
    const client = await signedIn();
    const descendants = await descendantsOf(client);
    const cases: [string, string, Filters][] = [
      ['pt-BR', 'raç', {}],
      ['pt-BR', 'RACAO', { unit: 2, stock: 'alert' }],
      ['pt-BR', 'pc-0001', {}],
      ['pt-BR', 'filhote', { category: 1, tags: ['caes'] }],
      ['en-US', 'dog', { price: PRICE_BUCKETS[1]! }],
      ['it-IT', 'CROCCHETTE', { stock: 'alert' }],
      ['it-IT', 'lattina', { unit: 1 }],
      ['it-IT', 'zzzz-nothing', {}],
      ['pt-BR', 'racao', { active: true }],
      ['en-US', 'food', { active: false }],
    ];
    for (const [lang, q, filters] of cases) {
      const all = await everyRow(client, lang, filters.unit);
      const suggestions = await get<ProductSuggestion[]>(client, `/products/suggest?${queryOf({ ...filters, q })}`, lang);
      const what = `${lang} ${q} ${queryOf(filters)}`;
      expect(suggestions, what).toEqual(expectedSuggestions(all, filters, q, descendants));
      expect(suggestions.length, what).toBeLessThanOrEqual(8);
    }
    // no text: no suggestion
    expect(await get<ProductSuggestion[]>(client, '/products/suggest', 'pt-BR')).toEqual([]);
  });
});

describe('a suggestion chosen: the list by its exact name or SKU', () => {
  it('the list and the facets hold the suggestion count, in each language and under the filters', async () => {
    const client = await signedIn();
    const descendants = await descendantsOf(client);
    const cases: [string, string, Filters][] = [
      ['pt-BR', 'latido', {}],
      ['pt-BR', 'raç', { unit: 2, stock: 'alert' }],
      ['pt-BR', 'pc-00', {}],
      ['en-US', 'adult', { tags: ['caes'] }],
      ['en-US', 'salmon', {}],
      ['it-IT', 'crocchette', { category: 1 }],
      ['it-IT', 'lattina', { active: true }],
    ];
    let chosen = 0;
    for (const [lang, q, filters] of cases) {
      const all = await everyRow(client, lang, filters.unit);
      const suggestions = await get<ProductSuggestion[]>(client, `/products/suggest?${queryOf({ ...filters, q })}`, lang);
      for (const suggestion of suggestions) {
        const exact: Filters = { ...filters, ...(suggestion.kind === 'name' ? { name: suggestion.value } : { sku: suggestion.value }) };
        const what = `${lang} ${q} ${queryOf(exact)}`;
        const page = await get<Page<ProductRow>>(client, `/products?${queryOf(exact)}&size=100`, lang);
        expect(page.total, what).toBe(suggestion.count);
        expect(
          page.items.every((r) => (suggestion.kind === 'name' ? r.name : r.sku) === suggestion.value),
          what,
        ).toBe(true);
        const facets = await get<ProductFacets>(client, `/products/facets?${queryOf(exact)}`, lang);
        expect(facets, what).toEqual(expectedFacets(all, exact, descendants));
        expect(facets.total, what).toBe(suggestion.count);
        chosen++;
      }
    }
    expect(chosen).toBeGreaterThan(20);
  });

  it('exact: another case or a part of the value matches nothing of it', async () => {
    const client = await signedIn();
    for (const lang of ['pt-BR', 'en-US', 'it-IT']) {
      const all = await everyRow(client, lang);
      const sample = all.filter((_, i) => i % 997 === 0);
      for (const r of sample) {
        for (const [field, value] of [
          ['name', r.name.toUpperCase()],
          ['name', r.name.slice(0, -1)],
          ['sku', r.sku.toLowerCase()],
          ['sku', r.sku.slice(1)],
        ] as const) {
          const what = `${lang} ${field}=${value}`;
          const page = await get<Page<ProductRow>>(client, `/products?${field}=${encodeURIComponent(value)}&size=100`, lang);
          const oracle = all.filter((row) => row[field] === value).map((row) => row.id);
          expect(
            page.items.map((row) => row.id).sort((a, b) => a - b),
            what,
          ).toEqual(oracle.sort((a, b) => a - b));
        }
      }
    }
  });
});
