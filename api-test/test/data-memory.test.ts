/*
 * A base da fase 1: os repositórios em memória (teto do RowCap, `list` sem teto, chave composta do estoque) e a
 * transação por pedido (desfeita num erro, gravada no diário só no commit).
 */
import { describe, expect, it } from 'vitest';
import { SaleCriteria, StockLevelCriteria, UserCriteria, type PetshopData } from 'petshop-core';
import { MemoryBackend, MemoryJournal } from 'petshop-data-memory';
import { InvalidRequestException } from 'wdc-framework-domain';

async function open(): Promise<{ backend: MemoryBackend; journal: MemoryJournal; data: PetshopData }> {
  const journal = new MemoryJournal();
  const backend = new MemoryBackend({ journal, today: () => '2026-12-04' });
  await backend.ready();
  const data = backend.open({ locale: 'pt-BR', today: () => '2026-12-04', now: () => '2026-12-04T11:30', user: null });
  return { backend, journal, data };
}

describe('repositórios em memória', () => {
  it('fetch segue o RowCap; list é a leitura interna, sem teto', async () => {
    const { data } = await open();
    const paid = new SaleCriteria().status().eq('paga');
    await expect(data.sales.fetch(paid)).rejects.toThrow(InvalidRequestException);
    expect(await data.sales.fetch(paid, 0, 10)).toHaveLength(10);
    const all = await data.sales.list(paid);
    expect(all.length).toBe(await data.sales.count(paid));
    expect(all.length).toBeGreaterThan(1000);
  });

  it('critério de lista: usuários de uma unidade', async () => {
    const { data } = await open();
    const users = await data.users.list(new UserCriteria().unitId().eq(3));
    expect(users.length).toBeGreaterThan(0);
    expect(users.every((u) => u.unitIds.includes(3))).toBe(true);
  });

  it('estoque: chave produto × unidade', async () => {
    const { data } = await open();
    const level = await data.stock.fetchById({ productId: 7, unitId: 2 });
    expect(level).toMatchObject({ productId: 7, unitId: 2 });
    const [same] = await data.stock.fetch(new StockLevelCriteria().productId().eq(7).unitId().eq(2), 0, 1);
    expect(same).toEqual(level);
  });
});

describe('transação por pedido', () => {
  it('erro desfaz as escritas; o diário só recebe o que foi confirmado', async () => {
    const { data, journal } = await open();
    const before = (await data.units.fetchById(1))!;
    await expect(
      data.transactions.required(async () => {
        await data.units.save({ ...before, name: 'Trocado' });
        throw new Error('falhou no meio');
      }),
    ).rejects.toThrow('falhou no meio');
    expect((await data.units.fetchById(1))?.name).toBe(before.name);
    expect((await journal.size()).changes).toBe(0);

    await data.transactions.required(() => data.units.save({ ...before, name: 'Confirmado' }));
    expect((await data.units.fetchById(1))?.name).toBe('Confirmado');
    const { changes } = await journal.load();
    expect(changes).toEqual([{ collection: 'unidades', key: 1, value: expect.objectContaining({ name: 'Confirmado' }) }]);
  });
});
