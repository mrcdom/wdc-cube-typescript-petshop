/*
 * The history entries: what Back reaches. A navigation the person made (a filter, a tab, a page) is an entry of its
 * own, and Back undoes it; the completion of the address already on screen (the record that got its id on the first
 * save, the cart that got an identity, a page the server corrected) is written over the entry, so that Back does not
 * land on the incomplete address (the empty form again, a page that corrects itself again).
 */
import { ProductDetailScope, ProductListScope } from 'petshop-frontend-presentation/products';
import { PosScope } from 'petshop-frontend-presentation/pos';
import { SalesScope } from 'petshop-frontend-presentation/sales';
import { ProductCreate, ProductDelete } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, productDetail, queried } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';
import { fakeServer, start as startPos } from './pos.fixture';
import { mockList, pageOf, start as startSales, summary } from './sales.fixture';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });

describe('history: the record that gets its id on the first save', () => {
  it('a new product saved: its address takes the place of the empty form, and Back goes to the list', async () => {
    const api = mockProducts();
    mockAction(ProductCreate, (action) => ({ product: { ...productDetail(50), ...action.fields } }));
    const h = await start('/store/products/list?prb=3');
    await (screenOf(h) as ProductListScope).onNew();
    await h.settle();
    expect(h.history.entries).toEqual(['/store/products/list?prb=3', '/store/products/detail?prb=3']);

    const detail = screenOf(h) as ProductDetailScope;
    expect(detail.isNew).toBe(true);
    detail.onSyncName('Ração Nova');
    detail.onPickCategory(2);
    detail.onPickSupplier(7);
    detail.onSyncPrice('10.00');
    detail.onSyncCost('6.00');
    await detail.onSave();
    await h.settle();
    expect(h.history.token).toBe('/store/products/detail?prb=3&pda=50');
    // written over the empty form: one entry for the record, none left for "new"
    expect(h.history.entries).toEqual(['/store/products/list?prb=3', '/store/products/detail?prb=3&pda=50']);

    h.history.back();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prb=3');
    expect(screenOf(h)).toBeInstanceOf(ProductListScope);
    expect(api.list).toHaveBeenLastCalledWith(queried({ category: 3 }));
    h.release();
  });

  it('the POS cart gets an identity with the first item: Back skips the empty cart', async () => {
    fakeServer();
    const h = await startPos('/store/pos');
    await (screenOf(h) as PosScope).onAddShortcut(1);
    await h.settle();
    expect(h.history.entries).toEqual(['/store/pos?pva=99']);
    h.release();
  });
});

describe('history: a navigation the person made is an entry of its own', () => {
  it('a filter is pushed, and Back undoes it', async () => {
    const api = mockProducts();
    const h = await start('/store/products/list');
    const list = screenOf(h) as ProductListScope;
    await list.onSelectCategory(3);
    await h.settle();
    await list.onToggleTag('caes');
    await h.settle();
    expect(h.history.entries).toEqual(['/store/products/list', '/store/products/list?prb=3', '/store/products/list?prb=3&prc=caes']);

    h.history.back();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list?prb=3');
    expect(list.tags.find((tag) => tag.tag === 'caes')?.selected ?? false).toBe(false);
    expect(api.list).toHaveBeenLastCalledWith(queried({ category: 3 }));

    h.history.back();
    await h.settle();
    expect(h.history.token).toBe('/store/products/list');
    h.release();
  });
});

describe('history: a page the server corrected', () => {
  it('a page beyond the last is corrected in place: no entry of its own, and Back does not land on it', async () => {
    mockList((query) => pageOf([summary(1)], Math.min(query.page, 2), 60));
    const h = await startSales('/store/sales');
    const sales = screenOf(h) as SalesScope;
    // a link to a page that no longer exists, opened over the list
    h.history.navigate('/store/sales?vdd=9');
    await h.settle();
    expect(h.history.token).toBe('/store/sales?vdd=3');
    expect(sales.page).toBe(3);
    expect(h.history.entries).toEqual(['/store/sales', '/store/sales?vdd=3']);

    h.history.back();
    await h.settle();
    expect(h.history.token).toBe('/store/sales');
    expect(sales.page).toBe(1);
    h.release();
  });
});

describe("history: a record's tabs are no stops of their own", () => {
  it('tabs changed on a product write over its entry; deleting it steps back to the list, and Back leaves the list', async () => {
    mockProducts();
    mockAction(ProductDelete, () => ({ deactivated: false }));
    const h = await start('/store/products/list?prb=3');
    await (screenOf(h) as ProductListScope).onOpen(50);
    await h.settle();
    const detail = screenOf(h) as ProductDetailScope;
    expect(h.history.entries).toHaveLength(2);
    for (const tab of detail.tabs.filter((t) => t !== 'data')) {
      await detail.onSelectTab(tab);
      await h.settle();
    }
    await detail.onSelectTab('data');
    await h.settle();
    // the record is one entry, whatever tab it shows
    expect(h.history.entries).toEqual(['/store/products/list?prb=3', '/store/products/detail?prb=3&pda=50']);

    await detail.onDelete();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(ProductListScope);
    expect(h.history.entries).toEqual(['/store/products/list?prb=3']);
    expect(h.history.ahead).toEqual([]);
    // Back leaves the list (here, the first entry: there is nowhere to go); Forward does not reopen the record
    expect(() => h.history.back()).toThrow('There is no entry to go back to');
    h.history.forward();
    await h.settle();
    expect(screenOf(h)).toBeInstanceOf(ProductListScope);
    h.release();
  });
});
