/*
 * Each backend's repositories, through the core interface: the RowCap limit, `list` without a limit, list criterion,
 * the stock composite key, language, and the per-request transaction (undone on an error; only what is committed
 * counts as a demo change).
 */
import { describe, expect, it } from 'vitest';
import { fetchAll, SaleCriteria, SpeciesCriteria, StockLevelCriteria, UserCriteria, type Locale, type PetshopRepo, type Service } from 'petshop-backend-domain';
import { InvalidRequestException, ProjectionValues } from 'wdc-persistence-domain';
import { backendOn, newStore, TODAY } from '../support/backends';

const PV = ProjectionValues.INSTANCE;

async function open(locale: Locale = 'pt-BR') {
  const backend = backendOn(newStore());
  await backend.ready();
  const as = (other: Locale): PetshopRepo => backend.open({ locale: other, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  return { backend, repo: as(locale), as };
}

describe('repositories', () => {
  it('fetch follows the RowCap; list is the internal read, without a limit', async () => {
    const { repo } = await open();
    const paid = new SaleCriteria().status().eq('paid');
    await expect(repo.sales.fetch(paid)).rejects.toThrow(InvalidRequestException);
    expect(await repo.sales.fetch(paid, 0, 10)).toHaveLength(10);
    const all = await fetchAll(repo.sales, paid);
    expect(all.length).toBe(await repo.sales.count(paid));
    expect(all.length).toBeGreaterThan(1000);
    // no order requested: the table's (insertion order, which is the ids' order)
    expect(all.map((s) => s.id)).toEqual([...all.map((s) => s.id!)].sort((a, b) => a - b));
    expect((await repo.sales.fetch(paid, 10, 5)).map((s) => s.id)).toEqual(all.slice(10, 15).map((s) => s.id));
  });

  it('list criterion: users of a unit', async () => {
    const { repo } = await open();
    const projection = { id: PV.i64, units: PV.singletonList({ unit: { id: PV.i64 } }) };
    const users = await fetchAll(repo.users, new UserCriteria().unitId().eq(3).withProjection(projection));
    expect(users.length).toBeGreaterThan(0);
    expect(users.every((u) => u.units!.some((x) => x.unit?.id === 3))).toBe(true);
    expect(await repo.users.count(new UserCriteria().unitId().in([3, 4]))).toBeGreaterThanOrEqual(users.length);
  });

  it('alternative groups (anyOf)', async () => {
    const { repo } = await open();
    const either = await fetchAll(repo.users, new UserCriteria().withAnyOf(new UserCriteria().login().eq('ana'), new UserCriteria().login().eq('davi')));
    expect(either.map((u) => u.login)).toEqual(['ana', 'davi']);
  });

  it('stock: product × unit key', async () => {
    const { repo } = await open();
    const level = (await repo.stock.fetchById({ productId: 7, unitId: 2 }))!;
    expect(level).toMatchObject({ product: { id: 7 }, unit: { id: 2 } });
    const [same] = await repo.stock.fetch(new StockLevelCriteria().productId().eq(7).unitId().eq(2), 0, 1);
    expect(same).toEqual(level);
    const other = await repo.stock.fetchById({ productId: 7, unitId: 1 });
    await repo.transactions.required(() => repo.stock.update({ ...level, quantity: level.quantity! + 3 }, level));
    expect((await repo.stock.fetchById({ productId: 7, unitId: 2 }))?.quantity).toBe(level.quantity! + 3);
    expect(await repo.stock.fetchById({ productId: 7, unitId: 1 })).toEqual(other);
  });

  it('species come in insertion order; translatable text compares in the language', async () => {
    const { as } = await open();
    const en = await fetchAll(as('en-US').species, new SpeciesCriteria());
    const pt = await fetchAll(as('pt-BR').species, new SpeciesCriteria());
    expect(pt.map((s) => s.id)).toEqual(en.map((s) => s.id));
    const dog = en.find((s) => s.id === 'dog')!;
    const dogPt = pt.find((s) => s.id === 'dog')!;
    expect(dog.name).not.toBe(dogPt.name);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq(dogPt.name))).toBe(1);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq(dog.name))).toBe(0);
    expect(await as('en-US').species.count(new SpeciesCriteria().name().eq(dog.name))).toBe(1);
  });

  it('saving in one language changes only its column; a new record applies to the default', async () => {
    const { as } = await open();
    const before = (await as('en-US').species.fetchById('dog'))!.name;
    await as('pt-BR').transactions.required(() => as('pt-BR').species.update({ id: 'dog', name: 'Cachorro' }));
    expect((await as('pt-BR').species.fetchById('dog'))?.name).toBe('Cachorro');
    expect((await as('en-US').species.fetchById('dog'))?.name).toBe(before);
    const created: Service = { category: 'bath', name: 'Bagno al cioccolato', minutes: 30, prices: { S: 1, M: 1, L: 1, XL: 1 }, color: '#000000' };
    await as('it-IT').transactions.required(() => as('it-IT').services.insert(created));
    expect((await as('it-IT').services.fetchById(created.id!))?.name).toBe('Bagno al cioccolato');
    expect((await as('en-US').services.fetchById(created.id!))?.name).toBe('Bagno al cioccolato');
    expect((await as('pt-BR').services.fetchById(created.id!))?.name).toBe('Bagno al cioccolato');
  });
});

describe('per-request transaction', () => {
  it('an error undoes the writes; only what is committed counts as a change', async () => {
    const { backend, repo } = await open();
    const before = (await repo.units.fetchById(1))!;
    await expect(
      repo.transactions.required(async () => {
        await repo.units.update({ ...before, name: 'Changed' }, before);
        throw new Error('failed midway');
      }),
    ).rejects.toThrow('failed midway');
    expect((await repo.units.fetchById(1))?.name).toBe(before.name);
    expect((await backend.demo.storage()).changes).toBe(0);

    await repo.transactions.required(() => repo.units.update({ ...before, name: 'Committed' }, before));
    expect((await repo.units.fetchById(1))?.name).toBe('Committed');
    expect((await backend.demo.storage()).changes).toBe(1);
  });
});
