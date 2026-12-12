/*
 * The common helpers' cache (`memo`): it keeps a computation for the length of the request, simultaneous calls share
 * it, and a failed one is not kept.
 */
import { describe, expect, it } from 'vitest';
import { sharedData } from 'petshop-backend-business';
import { openRepo } from '../repositories/support';

describe('memo', () => {
  it('simultaneous calls await the same computation', async () => {
    const { repo } = await openRepo();
    let runs = 0;
    const compute = async () => (await Promise.resolve(), ++runs);
    const all = await Promise.all([1, 2, 3, 4].map(() => sharedData.memo(repo, 'p', compute)));
    expect(all).toEqual([1, 1, 1, 1]);
    expect(runs).toBe(1);
  });

  it('a failing computation is not kept', async () => {
    const { repo } = await openRepo();
    let runs = 0;
    const compute = async () => {
      if (++runs === 1) throw new Error('failed');
      return runs;
    };
    await expect(sharedData.memo(repo, 'f', compute)).rejects.toThrow('failed');
    expect(await sharedData.memo(repo, 'f', compute)).toBe(2);
  });

  it('keeps only during the request', async () => {
    const { repo, as } = await openRepo();
    let runs = 0;
    const compute = async () => ++runs;
    await sharedData.memo(repo, 'k', compute);
    expect(await sharedData.memo(repo, 'k', compute)).toBe(1);
    // another request (another repo): recomputes
    expect(await sharedData.memo(as('pt-BR'), 'k', compute)).toBe(2);
  });
});
