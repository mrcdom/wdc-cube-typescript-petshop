/*
 * The common helpers' cache (`memo`): it stores only with a version stamp, and simultaneous requests share the computation.
 */
import { describe, expect, it } from 'vitest';
import { LOCALES, type PetshopRepo } from 'petshop-backend-domain';
import { generate } from 'petshop-backend-seed';
import { sharedData as neo } from 'petshop-backend-resources';
import { loadSeed, MemoryBackend } from 'petshop-backend-memory';

const TODAY = '2026-12-04';

const seeded = () => {
  const backend = new MemoryBackend();
  loadSeed(backend.db, generate(TODAY));
  return (locale: (typeof LOCALES)[number]): PetshopRepo => backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
};

describe('memo', () => {
  it('keeps while the versions do not change; recomputes after a write', async () => {
    const repo = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => ++runs;
    expect(await neo.memo(repo, 'k', [repo.products], compute)).toBe(1);
    expect(await neo.memo(repo, 'k', [repo.products], compute)).toBe(1);
    const product = (await repo.products.fetchById(1))!;
    await repo.products.save({ ...product, name: 'Other' });
    expect(await neo.memo(repo, 'k', [repo.products], compute)).toBe(2);
  });

  it('simultaneous calls await the same computation', async () => {
    const repo = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => (await Promise.resolve(), ++runs);
    const all = await Promise.all([1, 2, 3, 4].map(() => neo.memo(repo, 'p', [repo.products], compute)));
    expect(all).toEqual([1, 1, 1, 1]);
    expect(runs).toBe(1);
  });

  it('a failing computation is not kept', async () => {
    const repo = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => {
      if (++runs === 1) throw new Error('failed');
      return runs;
    };
    await expect(neo.memo(repo, 'f', [repo.products], compute)).rejects.toThrow('failed');
    expect(await neo.memo(repo, 'f', [repo.products], compute)).toBe(2);
  });

  it('without version() (as in SQL), keeps only during the request', async () => {
    const open = seeded();
    const repo = open('pt-BR');
    let runs = 0;
    const compute = async () => ++runs;
    const unversioned = {};
    await neo.memo(repo, 'k', [repo.products, unversioned], compute);
    expect(await neo.memo(repo, 'k', [repo.products, unversioned], compute)).toBe(1);
    // another request (other data): recomputes
    expect(await neo.memo(open('pt-BR'), 'k', [repo.products, unversioned], compute)).toBe(2);
  });
});
