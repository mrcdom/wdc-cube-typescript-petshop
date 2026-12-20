/*
 * The product list's panel (search phase 2): the facets loaded beside the page (the newest winning, a failure leaving
 * the grid), each category counted with its descendants, the tags, the stock choice and the price buckets with their
 * counts; the search box's suggestions (asked a moment after the last key, the newest winning, applied with a click or
 * Enter as the exact name or SKU, closed with Escape). Over test doubles, and over the in-process API: each count is what the list gives when
 * the choice is added.
 */
import {
  categoryOptionsOf,
  countsWithDescendants,
  priceBucketOptions,
  ProductListScope,
  SUGGEST_DELAY_MS,
  tagOptionsOf,
  type ProductSearchBoxScope,
} from 'petshop-frontend-presentation/products';
import { ApiError } from 'petshop-frontend-presentation/domain';
import { PRICE_BUCKETS, ProductFacetsGet, ProductSuggest, type ProductFacets, type ProductSuggestion } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIES, FACETS, mockProducts, queried, TAGS } from './catalog.fixture';
import { drain, startWithApi, useInProcessApi } from './customers-pets.fixture';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
const listOf = (h: Harness) => screenOf(h) as ProductListScope;
const boxOf = (h: Harness) => listOf(h).searchBox as ProductSearchBoxScope;
const nbsp = (text: string) => text.replace(/ /g, ' ');

/** Types each text as the person would, then lets the debounce run out (fake timers only for that). */
async function type(h: Harness, ...texts: string[]): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  for (const text of texts) boxOf(h).onSyncText(text);
  vi.advanceTimersByTime(SUGGEST_DELAY_MS);
  vi.useRealTimers();
  await h.settle();
}

const SUGGESTIONS: ProductSuggestion[] = [
  { kind: 'name', value: 'Ração Filhotes 10 kg', count: 2 },
  { kind: 'sku', value: 'PC-00012', count: 1 },
];

describe('the panel counts, pure', () => {
  it('each category with its descendants; a category absent has none', () => {
    const counts = countsWithDescendants(
      CATEGORIES,
      new Map([
        [2, 2],
        [3, 1],
      ]),
    );
    expect([...counts]).toEqual([
      [1, 3],
      [2, 2],
      [3, 1],
      [4, 0],
    ]);
    // a cycle counts once per path, never forever
    const cyclic = countsWithDescendants(
      [
        { id: 1, parentId: 2 },
        { id: 2, parentId: 1 },
      ],
      new Map([[1, 5]]),
    );
    expect([...cyclic]).toEqual([
      [1, 5],
      [2, 5],
    ]);
  });

  it('the tree and the cloud: the facets, or the catalog before them', () => {
    expect(categoryOptionsOf(CATEGORIES, undefined).map((c) => c.count)).toEqual([3, 2, 1, 0]);
    const facets: ProductFacets = { ...FACETS, categories: [{ id: 3, count: 4 }] };
    expect(categoryOptionsOf(CATEGORIES, facets).map((c) => c.count)).toEqual([4, 0, 4, 0]);
    expect(tagOptionsOf(TAGS, undefined, ['premium'])).toEqual([
      { tag: 'caes', label: 'Cães', count: 3, selected: false, empty: false },
      { tag: 'premium', label: 'Premium', count: 1, selected: true, empty: false },
    ]);
    expect(tagOptionsOf(TAGS, FACETS, ['premium']).map((t) => [t.tag, t.count, t.empty, t.selected])).toEqual([
      ['caes', 3, false, false],
      ['premium', 0, true, true],
    ]);
  });

  it('the price buckets: in reais, labelled, counted and the chosen one marked', () => {
    const buckets = priceBucketOptions(PRICE_BUCKETS, FACETS, { min: 20, max: 49.99 });
    expect(buckets.map((b) => [b.range, nbsp(b.label), b.count, b.selected])).toEqual([
      [{ min: 0, max: 19.99 }, 'Até R$ 19,99', 1, false],
      [{ min: 20, max: 49.99 }, 'R$ 20,00 a R$ 49,99', 2, true],
      [{ min: 50, max: 99.99 }, 'R$ 50,00 a R$ 99,99', 0, false],
      [{ min: 100, max: 199.99 }, 'R$ 100,00 a R$ 199,99', 0, false],
      [{ min: 200, max: 600 }, 'R$ 200,00 a R$ 600,00', 0, false],
    ]);
    expect(priceBucketOptions(PRICE_BUCKETS, undefined, undefined).every((b) => b.count === undefined && !b.selected)).toBe(true);
  });
});

describe('the facets beside the page', () => {
  it('loaded with the page, over the same filters (no order, no page): the tree, the cloud, the stock and the buckets', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list?pra=racao&prc=caes&pre=low&prf=2&prh=price:desc');
    const list = listOf(h);
    expect(api.facets).toHaveBeenCalledTimes(1);
    expect(api.facets).toHaveBeenCalledWith(queried({ q: 'racao', tags: 'caes', stock: 'low', unit: 1, page: undefined, sort: undefined, size: undefined }));
    expect(list.facets).toEqual(FACETS);
    expect(list.categories.map((c) => [c.name, c.count])).toEqual([
      ['Alimentação', 3],
      ['Ração para cães', 2],
      ['Petiscos', 1],
      ['Brinquedos', 0],
    ]);
    expect(list.tags.map((t) => [t.tag, t.count, t.empty])).toEqual([
      ['caes', 3, false],
      ['premium', 0, true],
    ]);
    expect(list.stockLabels).toEqual(['Todos (3)', 'Em dia (2)', 'Abaixo do mínimo (1)', 'Zerado (0)', 'Com alerta (baixo ou zerado) (1)']);
    expect(list.priceBuckets.map((b) => b.count)).toEqual([1, 2, 0, 0, 0]);
    h.release();
  });

  it('the page, the size and the order do not ask for them again; a filter does', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list');
    const list = listOf(h);
    await list.onQuery({ ...list.query, pageIndex: 1 });
    await list.onQuery({ ...list.query, sorting: [{ id: 'price', desc: true }] });
    await h.settle();
    expect(api.list).toHaveBeenCalledTimes(3);
    expect(api.facets).toHaveBeenCalledTimes(1);
    await list.onToggleTag('caes');
    await h.settle();
    expect(api.facets).toHaveBeenCalledTimes(2);
    expect(api.facets).toHaveBeenLastCalledWith(queried({ tags: 'caes' }));
    h.release();
  });

  it('a price bucket is a quick pick of the price filter; the chosen one again removes it', async () => {
    mockProducts();
    const h = await start('/store/products/list');
    const list = listOf(h);
    await list.onPriceBucket(1);
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prd=20..49.99');
    expect(list.priceBuckets[1]!.selected).toBe(true);
    await list.onPriceBucket(4);
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prd=200..600');
    await list.onPriceBucket(4);
    await h.settle();
    expect(h.history.token).toBe('/store/products/list');
    await list.onPriceBucket(99);
    await h.settle();
    expect(h.history.token).toBe('/store/products/list');
    h.release();
  });

  it('the answer to an old filter that arrives last stays quiet (R6)', async () => {
    mockProducts();
    const answers = new Map<string | undefined, ProductFacets>([
      ['2', { ...FACETS, total: 22 }],
      ['3', { ...FACETS, total: 33 }],
    ]);
    mockAction(ProductFacetsGet, (action) => ({ facets: answers.get(action.category === undefined ? undefined : String(action.category)) ?? FACETS }));
    const h = await start('/store/products/list');
    const list = listOf(h);
    const held = holdAction(ProductFacetsGet);
    await list.onSelectCategory(2);
    await list.onSelectCategory(3);
    expect(held.calls).toHaveLength(2);
    held.calls[1]!.release();
    await h.settle();
    held.calls[0]!.release();
    await h.settle();
    expect(list.facets?.total).toBe(33);
    held.restore();
    h.release();
  });

  it('a failure drops the counts (the catalog ones show), never the grid; nothing is reported', async () => {
    const api = mockProducts();
    mockAction(ProductFacetsGet, () => {
      throw new ApiError(500, { code: 'internal', message: 'down' });
    });
    const h = await start('/store/products/list');
    const list = listOf(h);
    expect(h.takeErrors()).toEqual([]);
    expect(list.facets).toBeUndefined();
    expect(list.error).toBeUndefined();
    expect(list.rows).toHaveLength(25);
    expect(list.categories.map((c) => c.count)).toEqual([3, 2, 1, 0]);
    expect(list.stockLabels[0]).toBe('Todos');
    // the next change asks again
    await list.onStockFilter('ok');
    await h.settle();
    expect(api.list).toHaveBeenCalledTimes(2);
    h.release();
  });
});

describe('the search box suggests', () => {
  it('a moment after the last key, once, over the other filters; fewer than 2 letters ask nothing', async () => {
    mockProducts();
    const suggest = mockAction(ProductSuggest, () => ({ suggestions: SUGGESTIONS }));
    const h = await start('/store/products/list?prb=2&prc=caes&pre=alert&prh=price:desc');
    await type(h, 'r');
    expect(suggest).not.toHaveBeenCalled();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    for (const text of ['ra', 'rac', 'raç']) boxOf(h).onSyncText(text);
    vi.advanceTimersByTime(SUGGEST_DELAY_MS - 1);
    expect(suggest).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    vi.useRealTimers();
    await h.settle();
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(suggest).toHaveBeenCalledWith(queried({ q: 'raç', category: 2, tags: 'caes', stock: 'alert', unit: 1, sort: undefined, active: undefined }));
    const box = boxOf(h);
    expect(box.suggestions.map((s) => [s.id, s.value, s.kindLabel, s.countLabel])).toEqual([
      ['name:Ração Filhotes 10 kg', 'Ração Filhotes 10 kg', 'Nome', '2 produtos'],
      ['sku:PC-00012', 'PC-00012', 'SKU', '1 produto'],
    ]);
    // typing doesn't touch the address
    expect(h.history.token).toBe('/store/products/list?prb=2&prc=caes&pre=alert&prh=price:desc');
    // back under 2 letters: closed
    boxOf(h).onSyncText('r');
    await h.settle();
    expect(box.suggestions).toEqual([]);
    h.release();
  });

  it('the newest wins: an older answer that arrives last stays quiet; a key silences the one on the way', async () => {
    mockProducts();
    mockAction(ProductSuggest, (action) => ({ suggestions: [{ kind: 'name' as const, value: `${action.search} 1`, count: 1 }] }));
    const h = await start('/store/products/list');
    const held = holdAction(ProductSuggest);
    await type(h, 'rac');
    await type(h, 'raca');
    expect(held.calls.map((c) => c.action.search)).toEqual(['rac', 'raca']);
    held.calls[1]!.release();
    await h.settle();
    held.calls[0]!.release();
    await h.settle();
    expect(boxOf(h).suggestions.map((s) => s.value)).toEqual(['raca 1']);
    // a key while one is on the way: it arrives and stays quiet (the list shown waits for the newest)
    await type(h, 'racao');
    boxOf(h).onSyncText('racao ');
    held.calls[2]!.release();
    await h.settle();
    expect(boxOf(h).suggestions.map((s) => s.value)).toEqual(['raca 1']);
    held.restore();
    h.release();
  });

  it('a click (or Enter on the highlighted) applies the suggestion: the exact SKU, its chip, the address, the list closed', async () => {
    const api = mockProducts();
    const facets = mockAction(ProductFacetsGet, () => ({ facets: FACETS }));
    mockAction(ProductSuggest, () => ({ suggestions: SUGGESTIONS }));
    const h = await start('/store/products/list?prf=3');
    await type(h, 'pc-0001');
    const box = boxOf(h);
    await box.onPick('sku:PC-00012');
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prk=PC-00012');
    expect(box.text).toBe('PC-00012');
    expect(box.search).toBe('PC-00012');
    expect(box.suggestions).toEqual([]);
    expect(api.list).toHaveBeenLastCalledWith(queried({ sku: 'PC-00012', q: undefined, name: undefined, page: 0 }));
    expect(facets).toHaveBeenLastCalledWith(queried({ sku: 'PC-00012', q: undefined, name: undefined }));
    expect(listOf(h).activeFilters).toEqual([{ id: 'sku', label: 'SKU: PC-00012' }]);
    h.release();
  });

  it('a name chosen: the exact name in place of the words search, its chip; removed, the list and the box let go', async () => {
    const api = mockProducts();
    const facets = mockAction(ProductFacetsGet, () => ({ facets: FACETS }));
    mockAction(ProductSuggest, () => ({ suggestions: SUGGESTIONS }));
    const h = await start('/store/products/list?pra=racao&prc=caes');
    await type(h, 'ração f');
    const box = boxOf(h);
    await box.onPick('name:Ração Filhotes 10 kg');
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prj=Ra%C3%A7%C3%A3o+Filhotes+10+kg&prc=caes');
    expect(api.list).toHaveBeenLastCalledWith(queried({ name: 'Ração Filhotes 10 kg', q: undefined, sku: undefined, tags: 'caes', page: 0 }));
    expect(facets).toHaveBeenLastCalledWith(queried({ name: 'Ração Filhotes 10 kg', q: undefined, tags: 'caes' }));
    const list = listOf(h);
    expect(list.activeFilters).toEqual([
      { id: 'name', label: 'Nome: Ração Filhotes 10 kg' },
      { id: 'tag:caes', label: '#Cães' },
    ]);
    expect(box.text).toBe('Ração Filhotes 10 kg');
    // the chip removed: the name off, the tag kept, the box empty
    await list.onRemoveFilter('name');
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prc=caes');
    expect(api.list).toHaveBeenLastCalledWith(queried({ name: undefined, q: undefined, tags: 'caes' }));
    expect(list.activeFilters.map((f) => f.id)).toEqual(['tag:caes']);
    expect(box.text).toBe('');
    h.release();
  });

  it('Enter after a suggestion chosen is the words search again; clearing the filters drops the exact one', async () => {
    const api = mockProducts();
    mockAction(ProductSuggest, () => ({ suggestions: SUGGESTIONS }));
    const h = await start('/store/products/list?prk=PC-00012');
    const box = boxOf(h);
    expect(box.text).toBe('PC-00012');
    expect(listOf(h).activeFilters.map((f) => f.id)).toEqual(['sku']);
    await box.onSearch();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?pra=PC-00012');
    expect(api.list).toHaveBeenLastCalledWith(queried({ q: 'PC-00012', sku: undefined }));
    await box.onPick('name:Ração Filhotes 10 kg');
    await h.settle();
    // nothing typed since: no suggestion in hand, nothing applied
    expect(h.history.token).toBe('/store/products/list?pra=PC-00012');
    await type(h, 'raç');
    await box.onPick('name:Ração Filhotes 10 kg');
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prj=Ra%C3%A7%C3%A3o+Filhotes+10+kg');
    await listOf(h).onClearFilters();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list');
    expect(box.text).toBe('');
    h.release();
  });

  it('a pasted address with the exact name or SKU: the chips, the queries, the suggestions asked without them', async () => {
    const api = mockProducts();
    const suggest = mockAction(ProductSuggest, () => ({ suggestions: SUGGESTIONS }));
    const h = await start('/store/products/list?prj=Ra%C3%A7%C3%A3o+Filhotes+10+kg&prb=2');
    expect(api.list).toHaveBeenLastCalledWith(queried({ name: 'Ração Filhotes 10 kg', category: 2 }));
    expect(listOf(h).activeFilters.map((f) => f.id)).toEqual(['name', 'category']);
    expect(boxOf(h).text).toBe('Ração Filhotes 10 kg');
    await type(h, 'pc-0');
    expect(suggest).toHaveBeenLastCalledWith(queried({ q: 'pc-0', category: 2, name: undefined, sku: undefined }));
    h.release();
  });

  it('Enter applies the text and closes the list; Escape closes it until the next key', async () => {
    mockProducts();
    const suggest = mockAction(ProductSuggest, () => ({ suggestions: SUGGESTIONS }));
    const h = await start('/store/products/list');
    await type(h, 'racao');
    const box = boxOf(h);
    expect(box.suggestions).toHaveLength(2);
    box.onDismiss();
    await h.settle();
    expect(box.suggestions).toEqual([]);
    await type(h, 'racao f');
    expect(suggest).toHaveBeenCalledTimes(2);
    expect(box.suggestions).toHaveLength(2);
    await box.onSearch();
    await h.settle();
    expect(box.suggestions).toEqual([]);
    expect(h.history.token).toBe('/store/products/list?pra=racao+f');
    h.release();
  });

  it('a failure only closes the list', async () => {
    mockProducts();
    mockAction(ProductSuggest, () => {
      throw new ApiError(500, { code: 'internal', message: 'down' });
    });
    const h = await start('/store/products/list');
    await type(h, 'racao');
    expect(boxOf(h).suggestions).toEqual([]);
    expect(h.takeErrors()).toEqual([]);
    h.release();
  });
});

describe('over the in-process API: each count is what the list gives when the choice is added', () => {
  it('the tree, a tag, a price bucket and the stock', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/products/list?pra=racao', server);
    const list = listOf(h);
    expect(list.facets?.total).toBe(list.total);
    // every product has one category: the roots, with their descendants, add up to the total
    const roots = list.categories.filter((c) => c.parentId === null);
    expect(roots.reduce((sum, c) => sum + c.count, 0)).toBe(list.total);

    const checks: [string, () => number, () => Promise<void>][] = [
      [
        'category',
        () => list.categories.find((c) => c.parentId === null && c.count > 0)!.count,
        () => list.onSelectCategory(list.categories.find((c) => c.parentId === null && c.count > 0)!.id),
      ],
      ['tag', () => list.tags.find((t) => !t.selected && t.count > 0)!.count, () => list.onToggleTag(list.tags.find((t) => !t.selected && t.count > 0)!.tag)],
      [
        'price',
        () => list.priceBuckets.find((b) => (b.count ?? 0) > 0)!.count!,
        () => list.onPriceBucket(list.priceBuckets.find((b) => (b.count ?? 0) > 0)!.index),
      ],
      ['stock', () => list.facets!.stock.find((s) => s.status === 'ok')!.count, () => list.onStockFilter('ok')],
    ];
    for (const [what, count, choose] of checks) {
      const expected = count();
      await choose();
      await drain(h);
      expect(list.total, what).toBe(expected);
      expect(list.facets?.total, what).toBe(expected);
    }
    h.release();
  });

  it('the suggestions come from the catalog and applying one finds its products', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/products/list', server);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    boxOf(h).onSyncText('raç');
    vi.advanceTimersByTime(SUGGEST_DELAY_MS);
    vi.useRealTimers();
    await drain(h);
    const box = boxOf(h);
    expect(box.suggestions.length).toBeGreaterThan(0);
    expect(box.suggestions.length).toBeLessThanOrEqual(8);
    expect(box.suggestions.every((s) => s.value.toLowerCase().startsWith('raç'))).toBe(true);
    for (const chosen of box.suggestions.map((s) => ({ ...s }))) {
      await box.onPick(chosen.id);
      await drain(h);
      const list = listOf(h);
      // the list holds exactly the suggestion's products, and its count
      expect(list.total, chosen.id).toBe(chosen.count);
      expect(list.facets?.total, chosen.id).toBe(chosen.count);
      expect(
        list.rows.every((row) => (chosen.kind === 'name' ? row.name : row.sku) === chosen.value),
        chosen.id,
      ).toBe(true);
      expect(list.activeFilters.map((f) => f.id)).toEqual([chosen.kind]);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      box.onSyncText('raç');
      vi.advanceTimersByTime(SUGGEST_DELAY_MS);
      vi.useRealTimers();
      await drain(h);
    }
    h.release();
  });
});
