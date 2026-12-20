/*
 * `GET /products`: the filters, the order and the page made by the repositories give the list the service used to
 * compute over every row (the oracle here: the full list read by key, then filtered, sorted with the Portuguese
 * collation, ties by id, and paged), on every backend: each filter alone and combined, every order field both ways,
 * the search in each language, the exact name (as each language reads it) and SKU, the stock of a unit or of every unit,
 * pages past the end.
 */
import { describe, expect, it } from 'vitest';
import type { Page, ProductRow } from 'petshop-shared-api';
import { normalize } from 'petshop-backend-domain/util/text';
import { signedIn, type Client } from '../support/helpers';

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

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

/** The list as the service computed it: filtered, sorted (texts in the collation, empty last), ties by id, paged. */
function expected(all: readonly ProductRow[], keep: (r: ProductRow) => boolean, sort: [keyof ProductRow, boolean][], page = 0, size = 25) {
  const value = (v: unknown) => (v === '' ? null : v);
  const compare = (a: ProductRow, b: ProductRow) => {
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

async function page(client: Client, query: string) {
  const body = await client.json<Page<ProductRow>>('GET', `/products?${query}`);
  return { items: body.items.map((r) => r.id), total: body.total, page: body.page };
}

describe('GET /products: filters, order and page in the repository', () => {
  it('each filter alone and combined, against the list computed over every row', async () => {
    const client = await signedIn();
    const all = await everyRow(client, 'pt-BR');
    const ofUnit = await everyRow(client, 'pt-BR', 2);
    // category 1 and its descendants
    const categories = await client.json<{ id: number; parentId: number | null }[]>('GET', '/categories');
    const food = new Set([1]);
    for (let grew = true; grew;) {
      grew = false;
      for (const c of categories) {
        if (c.parentId === null || !food.has(c.parentId) || food.has(c.id)) continue;
        food.add(c.id);
        grew = true;
      }
    }
    const words = (q: string) => (r: ProductRow) => {
      const text = normalize(`${r.name} ${r.sku} ${r.ean} ${r.categoryName}`);
      return normalize(q)
        .split(' ')
        .filter(Boolean)
        .every((w) => text.includes(w));
    };
    const byName: [keyof ProductRow, boolean][] = [['name', false]];
    const cases: [string, readonly ProductRow[], (r: ProductRow) => boolean, [keyof ProductRow, boolean][], number?, number?][] = [
      ['', all, () => true, byName],
      ['tags=caes,premium', all, (r) => r.tags.includes('caes') && r.tags.includes('premium'), byName],
      ['price=10..50', all, (r) => r.price >= 1000 && r.price <= 5000, byName],
      ['stock=low', all, (r) => r.stockStatus === 'low', byName],
      ['stock=alert&unit=2&sort=stock:desc', ofUnit, (r) => r.stockStatus !== 'ok', [['stock', true]]],
      ['stock=out_of_stock&unit=2', ofUnit, (r) => r.stockStatus === 'out_of_stock', byName],
      ['active=0', all, (r) => !r.active, byName],
      ['supplier=3&sort=cost:desc', all, (r) => r.supplierId === 3, [['cost', true]]],
      ['q=RAÇÃO%20filhote', all, words('RAÇÃO filhote'), byName],
      ['q=pc-0001', all, words('pc-0001'), byName],
      ['category=1&size=100&page=3', all, (r) => food.has(r.categoryId), byName, 3, 100],
      [
        'q=racao&tags=caes&price=10..100&sort=price:asc&page=1',
        all,
        (r) => words('racao')(r) && r.tags.includes('caes') && r.price >= 1000 && r.price <= 10000,
        [['price', false]],
        1,
      ],
      [
        'sort=categoryName:asc,price:desc&page=4',
        all,
        () => true,
        [
          ['categoryName', false],
          ['price', true],
        ],
        4,
      ],
      [
        'sort=supplierName:desc,sku:asc&size=50&page=999',
        all,
        () => true,
        [
          ['supplierName', true],
          ['sku', false],
        ],
        999,
        50,
      ],
    ];
    for (const [query, rows, keep, sort, at = 0, size = 25] of cases) {
      expect(await page(client, query), query).toEqual(expected(rows, keep, sort, at, size));
    }
  });

  it('every order field, both ways, in each language; the stock of the unit', async () => {
    const client = await signedIn();
    for (const lang of ['pt-BR', 'en-US', 'it-IT']) {
      const all = await everyRow(client, lang, 1);
      for (const field of ['id', 'sku', 'name', 'categoryName', 'price', 'cost', 'stock', 'supplierName', 'active'] as const) {
        for (const desc of [false, true]) {
          const query = `sort=${field}:${desc ? 'desc' : 'asc'}&unit=1&size=100&page=7`;
          const response = await client.call('GET', `/products?${query}`, undefined, { headers: { 'Accept-Language': lang } });
          const body = (await response.json()) as Page<ProductRow>;
          expect(
            body.items.map((r) => r.id),
            `${lang} ${query}`,
          ).toEqual(expected(all, () => true, [[field, desc]], 7, 100).items);
        }
      }
    }
  });

  it('the search in the language: the name and the category name as each language reads them', async () => {
    const client = await signedIn();
    for (const [lang, q] of [
      ['en-US', 'food'],
      ['it-IT', 'cibo cani'],
      ['pt-BR', 'alimentação'],
    ]) {
      const all = await everyRow(client, lang!);
      const words = normalize(q!).split(' ');
      const keep = (r: ProductRow) => words.every((w) => normalize(`${r.name} ${r.sku} ${r.ean} ${r.categoryName}`).includes(w));
      const response = await client.call('GET', `/products?q=${encodeURIComponent(q!)}&size=100`, undefined, { headers: { 'Accept-Language': lang! } });
      const body = (await response.json()) as Page<ProductRow>;
      expect({ items: body.items.map((r) => r.id), total: body.total, page: body.page }, `${lang} ${q}`).toEqual(
        expected(all, keep, [['name', false]], 0, 100),
      );
    }
  });

  it('the exact name as each language reads it, and the exact SKU, alone and with the other filters', async () => {
    const client = await signedIn();
    for (const lang of ['pt-BR', 'en-US', 'it-IT']) {
      const all = await everyRow(client, lang);
      const counts = new Map<string, number>();
      for (const r of all) counts.set(r.name, (counts.get(r.name) ?? 0) + 1);
      // a name several products share, one only one has, and a name of another language
      const shared = [...counts].find(([, n]) => n > 1)?.[0] ?? all[0]!.name;
      const single = [...counts].find(([, n]) => n === 1)?.[0] ?? all[1]!.name;
      const other = (await everyRow(client, lang === 'en-US' ? 'pt-BR' : 'en-US')).find((r) => !counts.has(r.name))?.name ?? 'none';
      const sku = all[7]!.sku;
      const enc = encodeURIComponent;
      const byName: [keyof ProductRow, boolean][] = [['name', false]];
      const cases: [string, (r: ProductRow) => boolean][] = [
        [`name=${enc(shared)}`, (r) => r.name === shared],
        [`name=${enc(single)}`, (r) => r.name === single],
        [`name=${enc(other)}`, (r) => r.name === other],
        [`name=${enc(shared)}&active=1`, (r) => r.name === shared && r.active],
        [`name=${enc(shared)}&tags=caes`, (r) => r.name === shared && r.tags.includes('caes')],
        [`sku=${enc(sku)}`, (r) => r.sku === sku],
        [`sku=${enc(sku)}&q=zzzz-nothing`, () => false],
        [`sku=${enc(sku)}&name=${enc(all[7]!.name)}`, (r) => r.sku === sku],
        [`sku=${enc(sku)}&name=${enc(all.find((r) => r.name !== all[7]!.name)!.name)}`, () => false],
      ];
      for (const [query, keep] of cases) {
        const response = await client.call('GET', `/products?${query}&size=100`, undefined, { headers: { 'Accept-Language': lang } });
        const body = (await response.json()) as Page<ProductRow>;
        expect({ items: body.items.map((r) => r.id), total: body.total, page: body.page }, `${lang} ${query}`).toEqual(expected(all, keep, byName, 0, 100));
      }
      expect(counts.get(shared)).toBeGreaterThan(0);
    }
  });
});
