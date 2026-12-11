/*
 * Products (batch C): server list in controlled mode (filters, order and page in the address, from the
 * concept), read guard (R10), response race (R6) and the record with tabs.
 */
import { ProductDetailScope, ProductImportScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { ApiError } from 'petshop-frontend-presentation/domain';
import { ProductCreate, ProductGet, ProductQuery, ProductUpdate } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, productDetail, queried } from './catalog.fixture';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
const listOf = (h: Harness) => screenOf(h) as ProductListScope;

describe('product list', () => {
  it('cold start with filters: query to the server and the address as it came', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list?pra=racao&prb=2&prc=caes,premium&prd=10..80&pre=alert&prf=2&prh=price:desc');
    const list = listOf(h);
    expect(list).toBeInstanceOf(ProductListScope);
    expect(h.history.token).toBe('/store/products/list?pra=racao&prb=2&prc=caes,premium&prd=10..80&pre=alert&prf=2&prh=price:desc');
    expect(api.list).toHaveBeenCalledWith(
      queried({ q: 'racao', category: 2, tags: 'caes,premium', price: '10..80', stock: 'alert', page: 1, size: 25, sort: 'price:desc', unit: 1 }),
    );
    expect(list.total).toBe(60);
    expect(list.rows).toHaveLength(25);
    expect(list.query).toMatchObject({ pageIndex: 1, pageSize: 25, sorting: [{ id: 'price', desc: true }] });
    expect(list.categoryLabel).toBe('Alimentação › Ração para cães');
    expect(list.activeFilters.map((f) => f.id)).toEqual(['search', 'category', 'tag:caes', 'tag:premium', 'price', 'stock']);
    expect(list.hasAdvancedFilters).toBe(true);
    h.release();
  });

  it('invalid order, unknown situation and size outside the list leave the address (R10)', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list?prh=bogus:asc,price:desc,name:up&pre=xyz&prg=7');
    expect(h.history.token).toBe('/store/products/list?prh=price:desc');
    expect(api.list).toHaveBeenLastCalledWith(queried({ sort: 'price:desc', stock: undefined, size: 25 }));
    h.release();
  });

  it('the price range from the address stays within the filter limits; the full range leaves (R10)', async () => {
    const api = mockProducts();
    let h = await start('/store/products/list?prd=0..600');
    expect(h.history.token).toBe('/store/products/list');
    expect(listOf(h).activeFilters).toEqual([]);
    h.release();
    h = await start('/store/products/list?prd=500..900');
    expect(h.history.token).toBe('/store/products/list?prd=500..600');
    expect(api.list).toHaveBeenLastCalledWith(queried({ price: '500..600' }));
    expect(listOf(h).priceShownLabel.replace(/\u00a0/g, ' ')).toBe('R$ 500,00 a R$ 600,00');
    h.release();
    h = await start('/store/products/list?prd=700..900');
    expect(h.history.token).toBe('/store/products/list');
    h.release();
  });

  it('opening and closing the import does not erase the typed and not yet applied search', async () => {
    mockProducts();
    const h = await start('/store/products/list?pra=racao');
    const list = listOf(h);
    list.onSyncSearch('osso');
    await list.onImport();
    await h.settle();
    expect(h.scope.dialog).toBeInstanceOf(ProductImportScope);
    expect(list.searchText).toBe('osso');
    await (h.scope.dialog as ProductImportScope).onClose();
    await h.settle();
    expect(listOf(h)).toBe(list);
    expect(list.searchText).toBe('osso');
    expect(h.history.token).toBe('/store/products/list?pra=racao');
    // applying and removing the search rewrite the field
    await list.onRemoveFilter('search');
    await h.settle();
    expect(list.searchText).toBe('');
    h.release();
  });

  it('page beyond the last: the server gives the last one and the address follows', async () => {
    mockProducts(60);
    const h = await start('/store/products/list?prf=99');
    expect(listOf(h).query.pageIndex).toBe(2);
    expect(h.history.token).toBe('/store/products/list?prf=3');
    h.release();
  });

  it('the grid asks for another order: back to the first page and the address changes, no flip', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list?prf=2');
    const list = listOf(h);
    await list.onQuery({
      ...list.query,
      sorting: [
        { id: 'stock', desc: false },
        { id: 'imagem', desc: true },
      ],
    });
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prh=stock:asc');
    expect(listOf(h)).toBe(list);
    expect(api.list).toHaveBeenLastCalledWith(queried({ page: 0, sort: 'stock:asc' }));

    await list.onQuery({ ...list.query, pageIndex: 3 });
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prf=3&prh=stock:asc');
    h.release();
  });

  it('filters: category, tag, price range, stock, search and clear', async () => {
    mockProducts();
    const h = await start('/store/products/list?prf=3');
    const list = listOf(h);
    await list.onSelectCategory(3);
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prb=3');
    await list.onToggleTag('caes');
    await list.onPriceRange({ min: 20, max: 600 });
    await list.onStockFilter('out_of_stock');
    list.onSyncSearch('  osso ');
    await list.onSearch();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?pra=osso&prb=3&prc=caes&prd=20..600&pre=out_of_stock');
    expect(list.tags.find((t) => t.tag === 'caes')!.selected).toBe(true);
    // the full range removes the filter
    await list.onPriceRange({ min: 0, max: 600 });
    await list.onRemoveFilter('tag:caes');
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?pra=osso&prb=3&pre=out_of_stock');
    await list.onClearFilters();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list');
    h.release();
  });

  it('the response to an old filter that arrives last stays quiet (R6)', async () => {
    mockProducts();
    const h = await start('/store/products/list');
    const list = listOf(h);
    const held = holdAction(ProductQuery);
    await list.onSelectCategory(2);
    await list.onSelectCategory(3);
    expect(held.calls).toHaveLength(2);
    held.calls[1]!.release();
    await h.settle();
    held.calls[0]!.release();
    await h.settle();
    expect(list.loading).toBe(false);
    expect(h.history.token).toBe('/store/products/list?prb=3');
    held.restore();
    h.release();
  });

  it('opens the record with the row at hand and goes back to the filtered list', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list?prb=2&prf=2');
    await listOf(h).onOpen(27);
    await h.settle();
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail).toBeInstanceOf(ProductDetailScope);
    expect(h.history.token).toBe('/store/products/detail?prb=2&prf=2&pda=27');
    expect(detail.title).toBe('Produto 27');
    expect(detail.priceText).toBe('270.00');
    await detail.onBack();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prb=2&prf=2');
    expect(api.list).toHaveBeenLastCalledWith(queried({ category: 2, page: 1 }));
    h.release();
  });
});

describe('product record', () => {
  it('cold start on the stock tab; switching tabs changes only the address', async () => {
    mockProducts();
    const h = await start('/store/products/detail?pda=4&pdb=stock');
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.tab).toBe('stock');
    expect(detail.levels.map((l) => l.statusLabel)).toEqual(['Em dia', 'Zerado']);
    expect(detail.categoryOptions.map((o) => o.label)).toEqual(['Alimentação › Petiscos', 'Alimentação › Ração para cães', 'Brinquedos']);
    await detail.onSelectTab('data');
    await h.settle();
    expect(h.history.token).toBe('/store/products/detail?pda=4');
    expect(screenOf(h)).toBe(detail);
    h.release();
  });

  it('edits and saves; validation holds what is missing', async () => {
    mockProducts();
    const update = mockAction(ProductUpdate, (action) => ({ product: productDetail(Number(action.pathParams['id'])) }));
    const h = await start('/store/products/detail?pda=4');
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.dirty).toBe(false);
    detail.onSyncPrice('');
    expect(detail.dirty).toBe(true);
    await detail.onSave();
    await h.settle();
    expect(update).not.toHaveBeenCalled();
    expect(detail.priceError).toBe('Informe o preço.');
    detail.onSyncPrice('45.90');
    detail.onSyncTags('Cães, Grain free');
    expect(detail.marginLabel).toBe('47,7%');
    await detail.onSave();
    await h.settle();
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ pathParams: { id: 4 }, body: expect.objectContaining({ price: 4590, tags: ['caes', 'grain-free'] }) }),
    );
    expect(detail.notice).toBe('Alterações gravadas.');
    h.release();
  });

  it('creation: no id, empty form; saving puts the id in the address', async () => {
    mockProducts();
    const create = mockAction(ProductCreate, (action) => ({ product: { ...productDetail(50), ...(action.body as object) } }));
    const h = await start('/store/products/detail');
    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.isNew).toBe(true);
    expect(detail.heading).toBe('Novo produto');
    detail.onSyncName('Ração Nova');
    detail.onPickCategory(2);
    detail.onPickSupplier(7);
    detail.onSyncPrice('10.00');
    detail.onSyncCost('6.00');
    await detail.onSave();
    await h.settle();
    expect(create).toHaveBeenCalled();
    expect(h.history.token).toBe('/store/products/detail?pda=50');
    h.release();
  });

  it('a product that does not exist: notice on screen, no unexpected error', async () => {
    mockProducts();
    mockAction(ProductGet, () => {
      throw new ApiError(404, { code: 'not_found', message: 'Produto não encontrado.', reason: 'catalog.product_not_found' });
    });
    const h = await start('/store/products/detail?pda=999');
    expect((screenOf(h) as ProductDetailScope).error).toBe('O produto 999 não existe (ou foi excluído).');
    h.release();
  });
});
