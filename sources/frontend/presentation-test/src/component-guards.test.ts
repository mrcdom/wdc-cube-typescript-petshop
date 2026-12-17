/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The guard of the functions screens hand to components (`OwnerHandler`): the owner passes a plain
 * function, and the component calls it inside one of its own actions. An exception from the owner must reach the
 * application's `unexpected` (the visual handling of any action), without escaping to the view.
 */
import { CustomerQuery, DashboardGet, ServiceQuery } from 'petshop-shared-api';
import { ProductListPresenter, type ProductListScope } from 'petshop-frontend-presentation/products';
import { DashboardPresenter, type DashboardScope } from 'petshop-frontend-presentation/dashboard';
import { PosPresenter, type PosScope } from 'petshop-frontend-presentation/pos';
import { StockMovementPresenter, type StockMovementScope } from 'petshop-frontend-presentation/stock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { settle } from 'wdc-cube-test';
import { mockProducts, mockStock } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Makes the (protected) method of the owner presenter throw `boom`. */
function failOwner(prototype: object, method: string, boom: Error) {
  return vi.spyOn(prototype as Record<string, () => Promise<void>>, method).mockRejectedValue(boom);
}

/** The component's action finished without rejecting, and the owner's error was reported (once). */
async function expectReported(h: Harness, run: () => Promise<unknown>, boom: Error) {
  await expect(run()).resolves.toBeUndefined();
  await settle();
  const errors = h.takeErrors();
  expect(errors.map((e) => e.error)).toEqual([boom]);
}

describe("guard of the owner's functions in components", () => {
  it('period picker (dashboard): the failure of onPeriod is reported', async () => {
    mockAction(DashboardGet, () => new Promise(() => {})); // the data does not matter here
    const h = await startPetshop('/store/dashboard', { session: sessionOf('manager') });
    const boom = new Error('owner failure (period)');
    const owner = failOwner(DashboardPresenter.prototype, 'onPeriod', boom);
    const picker = (screenOf(h) as DashboardScope).periodPicker!;
    await expectReported(h, () => picker.onPick('7d'), boom);
    expect(owner).toHaveBeenCalledWith('7d');
    h.release();
  });

  it('customer picker (POS): the failures of onChange and onClear are reported', async () => {
    mockAction(ServiceQuery, () => ({ services: [] }));
    mockAction(CustomerQuery, () => ({ page: { items: [{ id: 10, name: 'Carla Souza', cpf: '', phones: [] } as never], total: 1, page: 0, size: 25 } }));
    const h = await startPetshop('/store/pos', { session: sessionOf('cashier') });
    const picker = (screenOf(h) as PosScope).customerPicker!;
    await picker.find('car');

    const boomPick = new Error('owner failure (pick customer)');
    failOwner(PosPresenter.prototype, 'onPickCustomer', boomPick);
    await expectReported(h, () => picker.onPick(10), boomPick);

    const boomClear = new Error('owner failure (clear customer)');
    failOwner(PosPresenter.prototype, 'onClearCustomer', boomClear);
    await expectReported(h, () => picker.onClear(), boomClear);
    h.release();
  });

  it('product picker (stock movement): the failure of onPickProduct is reported', async () => {
    mockStock();
    mockProducts();
    const h = await startPetshop('/store/stock/movement', { session: sessionOf('manager') });
    const picker = (h.scope.dialog as StockMovementScope).picker!;
    await picker.onSearch('product');
    const boom = new Error('owner failure (product)');
    const owner = failOwner(StockMovementPresenter.prototype, 'onPickProduct', boom);
    await expectReported(h, () => picker.onPick(1), boom);
    expect(owner).toHaveBeenCalledWith(1);
    h.release();
  });

  it('search box (product list): the failure of onApply is reported', async () => {
    mockProducts();
    const h = await startPetshop('/store/products/list', { session: sessionOf('manager') });
    const box = (screenOf(h) as ProductListScope).searchBox!;
    const boom = new Error('owner failure (search)');
    const owner = vi.spyOn(ProductListPresenter.prototype as unknown as Record<string, () => void>, 'go').mockImplementation(() => {
      throw boom;
    });
    box.onSyncText('pc-0001');
    await expectReported(h, () => box.onSearch(), boom);
    expect(owner).toHaveBeenCalledWith({ search: 'pc-0001' });
    h.release();
  });
});
