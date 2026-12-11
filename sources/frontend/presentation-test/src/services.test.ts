/*
 * Services (batch C): price table edited cell by cell (pending until saved), category in the
 * address with a guard, price adjustment and the new service dialog (notifies the screen; cancelling does not).
 */
import { ServiceNewScope, ServicesScope } from 'petshop-frontend-presentation/services';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockServices } from './catalog.fixture';
import { screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
const screen = (h: Harness) => screenOf(h) as ServicesScope;

describe('services', () => {
  it('cold start with a category; an unknown category leaves the address', async () => {
    mockServices();
    const h = await start('/store/services?sva=grooming');
    expect(screen(h)).toBeInstanceOf(ServicesScope);
    expect(screen(h).rows.map((r) => r.name)).toEqual(['Tosa higiênica']);
    expect(screen(h).tabs.map((t) => t.label)).toEqual(['Todos (3)', 'Banho (2)', 'Tosa (1)']);
    expect(screen(h).tabIndex).toBe(2);
    h.release();

    const h2 = await start('/store/services?sva=xx');
    expect(h2.history.token).toBe('/store/services');
    expect(screen(h2).rows).toHaveLength(3);
    h2.release();
  });

  it('edits cells: stays pending (highlighted), survives the tab switch and saves in one batch', async () => {
    const api = mockServices();
    const h = await start('/store/services');
    const scope = screen(h);
    await scope.onEditCell(1, 'S', 47.5);
    await scope.onEditCell(1, 'minutes', 75);
    await scope.onEditCell(3, 'XL', 77); // same as before: does not count
    await h.settle();
    expect(scope.pendingCount).toBe(2);
    expect(scope.rows[0]!.changed).toEqual(['minutes', 'S']);
    expect(scope.rows[0]!.S).toBe(47.5);
    expect(scope.summary).toBe('3 serviços · 2 alterações em 1 serviço, não gravadas');

    await scope.onSelectCategory('grooming');
    await h.settle();
    expect(h.history.token).toBe('/store/services?sva=grooming');
    expect(scope.pendingCount).toBe(2);

    await scope.onSave();
    await h.settle();
    expect(api.update).toHaveBeenCalledWith(1, { minutes: 75 });
    expect(api.savePrices).toHaveBeenCalledWith([{ id: 1, prices: { S: 4750, M: 6100, L: 8200, XL: 11100 } }]);
    expect(scope.pendingCount).toBe(0);
    expect(scope.notice).toBe('Alteração de 1 serviço gravada.');
    h.release();
  });

  it('percentage adjustment on the tab\'s services, rounded to R$ 0.10', async () => {
    mockServices();
    const h = await start('/store/services?sva=bath');
    const scope = screen(h);
    scope.onSyncAdjust('10');
    await scope.onAdjust();
    await h.settle();
    expect(scope.rows[0]!.S).toBe(49.5);
    expect(scope.pendingServices).toBe(2);
    await scope.onDiscard();
    await h.settle();
    expect(scope.pendingCount).toBe(0);
    expect(scope.rows[0]!.S).toBe(45);
    h.release();
  });

  it('new service: cancelling does not reload; adding notifies the screen and goes back', async () => {
    const api = mockServices();
    const h = await start('/store/services');
    await screen(h).onNew();
    await h.settle();
    expect(h.history.token).toBe('/store/services/new');
    let dialog = h.scope.dialog as ServiceNewScope;
    expect(dialog.categories.map((c) => c.label)).toEqual(['Banho', 'Tosa']);
    await dialog.onClose();
    await h.settle();
    expect(api.list).toHaveBeenCalledTimes(1);

    await screen(h).onNew();
    await h.settle();
    dialog = h.scope.dialog as ServiceNewScope;
    await dialog.onSave();
    expect(dialog.nameError).toBe('Informe o nome.');
    dialog.onSyncName('Hidratação');
    dialog.onPickCategory(0);
    dialog.onSyncMinutes('40');
    for (const size of dialog.sizes) dialog.onSyncPrice(size, '30.00');
    await dialog.onSave();
    await h.settle();
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Hidratação', category: 'bath', minutes: 40, color: '#4f9bd9' }));
    expect(h.history.token).toBe('/store/services');
    expect(api.list).toHaveBeenCalledTimes(2);
    h.release();
  });

  it('pasted link to the dialog: opens over the screen', async () => {
    mockServices();
    const h = await start('/store/services/new?sva=bath');
    expect(h.scope.dialog).toBeInstanceOf(ServiceNewScope);
    expect(screen(h)).toBeInstanceOf(ServicesScope);
    h.release();
  });
});
