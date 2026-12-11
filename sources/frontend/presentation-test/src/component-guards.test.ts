/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A guarda das funções que as telas entregam aos componentes (`OwnerHandler`): o dono passa uma função
 * comum, e o componente a chama dentro de uma ação dele. Uma exceção do dono tem de chegar ao
 * `unexpected` da aplicação (o tratamento visual de qualquer ação), sem escapar para a view.
 */
import { CustomerQuery, DashboardGet, ServiceQuery } from 'petshop-shared-api';
import { DashboardPresenter, type DashboardScope } from 'petshop-frontend-presentation/dashboard';
import { PosPresenter, type PosScope } from 'petshop-frontend-presentation/pos';
import { StockMovementPresenter, type StockMovementScope } from 'petshop-frontend-presentation/stock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { settle } from 'wdc-cube-test';
import { mockProducts, mockStock } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Faz o método (protegido) do presenter dono lançar `boom`. */
function failOwner(prototype: object, method: string, boom: Error) {
  return vi.spyOn(prototype as Record<string, () => Promise<void>>, method).mockRejectedValue(boom);
}

/** A ação do componente terminou sem rejeitar, e o erro do dono foi relatado (uma vez). */
async function expectReported(h: Harness, run: () => Promise<unknown>, boom: Error) {
  await expect(run()).resolves.toBeUndefined();
  await settle();
  const errors = h.takeErrors();
  expect(errors.map((e) => e.error)).toEqual([boom]);
}

describe('guarda das funções do dono nos componentes', () => {
  it('seletor de período (painel): a falha de onPeriod é relatada', async () => {
    mockAction(DashboardGet, () => new Promise(() => {})); // os dados não importam aqui
    const h = await startPetshop('/store/dashboard', { session: sessionOf('manager') });
    const boom = new Error('falha no dono (período)');
    const owner = failOwner(DashboardPresenter.prototype, 'onPeriod', boom);
    const picker = (screenOf(h) as DashboardScope).periodPicker!;
    await expectReported(h, () => picker.onPick('7d'), boom);
    expect(owner).toHaveBeenCalledWith('7d');
    h.release();
  });

  it('seletor de tutor (PDV): as falhas de onChange e de onClear são relatadas', async () => {
    mockAction(ServiceQuery, () => ({ services: [] }));
    mockAction(CustomerQuery, () => ({ page: { items: [{ id: 10, name: 'Carla Souza', cpf: '', phones: [] } as never], total: 1, page: 0, size: 25 } }));
    const h = await startPetshop('/store/pos', { session: sessionOf('cashier') });
    const picker = (screenOf(h) as PosScope).customerPicker!;
    await picker.find('car');

    const boomPick = new Error('falha no dono (escolher tutor)');
    failOwner(PosPresenter.prototype, 'onPickCustomer', boomPick);
    await expectReported(h, () => picker.onPick(10), boomPick);

    const boomClear = new Error('falha no dono (limpar tutor)');
    failOwner(PosPresenter.prototype, 'onClearCustomer', boomClear);
    await expectReported(h, () => picker.onClear(), boomClear);
    h.release();
  });

  it('seletor de produto (movimento de estoque): a falha de onPickProduct é relatada', async () => {
    mockStock();
    mockProducts();
    const h = await startPetshop('/store/stock/movement', { session: sessionOf('manager') });
    const picker = (h.scope.dialog as StockMovementScope).picker!;
    await picker.onSearch('product');
    const boom = new Error('falha no dono (produto)');
    const owner = failOwner(StockMovementPresenter.prototype, 'onPickProduct', boom);
    await expectReported(h, () => picker.onPick(1), boom);
    expect(owner).toHaveBeenCalledWith(1);
    h.release();
  });
});
