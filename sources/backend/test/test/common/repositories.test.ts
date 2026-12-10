/*
 * Os repositórios de cada backend, pela interface do núcleo: teto do RowCap, `list` sem teto, critério de lista,
 * chave composta do estoque, idioma, e a transação por pedido (desfeita num erro; só o confirmado conta como
 * alteração da demonstração).
 */
import { describe, expect, it } from 'vitest';
import { SaleCriteria, SpeciesCriteria, StockLevelCriteria, UserCriteria, type Locale, type PetshopData } from 'petshop-backend-domain';
import { InvalidRequestException } from 'wdc-framework-domain';
import { backendOn, newStore, TODAY } from '../support/backends';

async function open(locale: Locale = 'pt-BR') {
  const backend = backendOn(newStore());
  await backend.ready();
  const as = (other: Locale): PetshopData => backend.open({ locale: other, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  return { backend, data: as(locale), as };
}

describe('repositórios', () => {
  it('fetch segue o RowCap; list é a leitura interna, sem teto', async () => {
    const { data } = await open();
    const paid = new SaleCriteria().status().eq('paga');
    await expect(data.sales.fetch(paid)).rejects.toThrow(InvalidRequestException);
    expect(await data.sales.fetch(paid, 0, 10)).toHaveLength(10);
    const all = await data.sales.list(paid);
    expect(all.length).toBe(await data.sales.count(paid));
    expect(all.length).toBeGreaterThan(1000);
    // sem ordem pedida: a da tabela (a de inclusão, que é a dos ids)
    expect(all.map((s) => s.id)).toEqual([...all.map((s) => s.id)].sort((a, b) => a - b));
    expect((await data.sales.fetch(paid, 10, 5)).map((s) => s.id)).toEqual(all.slice(10, 15).map((s) => s.id));
  });

  it('critério de lista: usuários de uma unidade', async () => {
    const { data } = await open();
    const users = await data.users.list(new UserCriteria().unitId().eq(3));
    expect(users.length).toBeGreaterThan(0);
    expect(users.every((u) => u.unitIds.includes(3))).toBe(true);
    expect(await data.users.count(new UserCriteria().unitId().in([3, 4]))).toBeGreaterThanOrEqual(users.length);
  });

  it('grupos alternativos (anyOf)', async () => {
    const { data } = await open();
    const either = await data.users.list(new UserCriteria().withAnyOf(new UserCriteria().login().eq('ana'), new UserCriteria().login().eq('davi')));
    expect(either.map((u) => u.login)).toEqual(['ana', 'davi']);
  });

  it('estoque: chave produto × unidade', async () => {
    const { data } = await open();
    const level = await data.stock.fetchById({ productId: 7, unitId: 2 });
    expect(level).toMatchObject({ productId: 7, unitId: 2 });
    const [same] = await data.stock.fetch(new StockLevelCriteria().productId().eq(7).unitId().eq(2), 0, 1);
    expect(same).toEqual(level);
    const other = await data.stock.fetchById({ productId: 7, unitId: 1 });
    await data.transactions.required(() => data.stock.save({ ...level!, quantity: level!.quantity + 3 }));
    expect((await data.stock.fetchById({ productId: 7, unitId: 2 }))?.quantity).toBe(level!.quantity + 3);
    expect(await data.stock.fetchById({ productId: 7, unitId: 1 })).toEqual(other);
  });

  it('as espécies vêm na ordem de inclusão; o texto traduzível compara no idioma', async () => {
    const { as } = await open();
    const en = await as('en-US').species.list(new SpeciesCriteria());
    const pt = await as('pt-BR').species.list(new SpeciesCriteria());
    expect(pt.map((s) => s.id)).toEqual(en.map((s) => s.id));
    const dog = en.find((s) => s.id === 'cao')!;
    const cao = pt.find((s) => s.id === 'cao')!;
    expect(dog.name).not.toBe(cao.name);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq(cao.name))).toBe(1);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq(dog.name))).toBe(0);
    expect(await as('en-US').species.count(new SpeciesCriteria().name().eq(dog.name))).toBe(1);
  });

  it('gravar num idioma muda só a coluna dele; registro novo vale para o padrão', async () => {
    const { as } = await open();
    const before = (await as('en-US').species.fetchById('cao'))!.name;
    await as('pt-BR').transactions.required(() => as('pt-BR').species.update({ id: 'cao', name: 'Cachorro' }));
    expect((await as('pt-BR').species.fetchById('cao'))?.name).toBe('Cachorro');
    expect((await as('en-US').species.fetchById('cao'))?.name).toBe(before);
    const created = await as('it-IT').transactions.required(() =>
      as('it-IT').services.create({ category: 'banho', name: 'Bagno al cioccolato', minutes: 30, prices: { P: 1, M: 1, G: 1, GG: 1 }, color: '#000000' }),
    );
    expect(created.name).toBe('Bagno al cioccolato');
    expect((await as('en-US').services.fetchById(created.id))?.name).toBe('Bagno al cioccolato');
    expect((await as('pt-BR').services.fetchById(created.id))?.name).toBe('Bagno al cioccolato');
  });
});

describe('transação por pedido', () => {
  it('erro desfaz as escritas; só o confirmado conta como alteração', async () => {
    const { backend, data } = await open();
    const before = (await data.units.fetchById(1))!;
    await expect(
      data.transactions.required(async () => {
        await data.units.save({ ...before, name: 'Trocado' });
        throw new Error('falhou no meio');
      }),
    ).rejects.toThrow('falhou no meio');
    expect((await data.units.fetchById(1))?.name).toBe(before.name);
    expect((await backend.demo.storage()).changes).toBe(0);

    await data.transactions.required(() => data.units.save({ ...before, name: 'Confirmado' }));
    expect((await data.units.fetchById(1))?.name).toBe('Confirmado');
    expect((await backend.demo.storage()).changes).toBe(1);
  });
});
