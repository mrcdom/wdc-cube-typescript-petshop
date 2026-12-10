/*
 * O cache dos ajudantes comuns (`memo`): guarda só com carimbo de versão, e pedidos simultâneos dividem o cálculo.
 */
import { describe, expect, it } from 'vitest';
import { generate, LOCALES, type PetshopData } from 'petshop-backend-domain';
import { sharedData as neo } from 'petshop-backend-resources';
import { loadSeed, MemoryBackend } from 'petshop-backend-memory';

const TODAY = '2026-12-04';

const seeded = () => {
  const backend = new MemoryBackend();
  loadSeed(backend.tables, generate(TODAY));
  return (locale: (typeof LOCALES)[number]): PetshopData => backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
};

describe('memo', () => {
  it('guarda enquanto as versões não mudam; recalcula depois de uma escrita', async () => {
    const data = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => ++runs;
    expect(await neo.memo(data, 'k', [data.pets], compute)).toBe(1);
    expect(await neo.memo(data, 'k', [data.pets], compute)).toBe(1);
    const pet = (await data.pets.fetchById(1))!;
    await data.pets.save({ ...pet, name: 'Outro' });
    expect(await neo.memo(data, 'k', [data.pets], compute)).toBe(2);
  });

  it('chamadas simultâneas esperam o mesmo cálculo', async () => {
    const data = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => (await Promise.resolve(), ++runs);
    const all = await Promise.all([1, 2, 3, 4].map(() => neo.memo(data, 'p', [data.pets], compute)));
    expect(all).toEqual([1, 1, 1, 1]);
    expect(runs).toBe(1);
  });

  it('um cálculo que falha não fica guardado', async () => {
    const data = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => {
      if (++runs === 1) throw new Error('falhou');
      return runs;
    };
    await expect(neo.memo(data, 'f', [data.pets], compute)).rejects.toThrow('falhou');
    expect(await neo.memo(data, 'f', [data.pets], compute)).toBe(2);
  });

  it('sem version() (como no SQL), guarda só durante o pedido', async () => {
    const open = seeded();
    const data = open('pt-BR');
    let runs = 0;
    const compute = async () => ++runs;
    const unversioned = {};
    await neo.memo(data, 'k', [data.pets, unversioned], compute);
    expect(await neo.memo(data, 'k', [data.pets, unversioned], compute)).toBe(1);
    // outro pedido (outros dados): recalcula
    expect(await neo.memo(open('pt-BR'), 'k', [data.pets, unversioned], compute)).toBe(2);
  });
});
