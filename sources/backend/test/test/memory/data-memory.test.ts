/*
 * The memory journal: it only receives what was committed, with the last value per collection and key.
 */
import { describe, expect, it } from 'vitest';
import { MemoryBackend, MemoryJournal } from 'petshop-backend-memory';

describe('in-memory journal', () => {
  it('the journal only receives what was committed', async () => {
    const journal = new MemoryJournal();
    const backend = new MemoryBackend({ journal, today: () => '2026-12-04' });
    await backend.ready();
    const data = backend.open({ locale: 'pt-BR', today: () => '2026-12-04', now: () => '2026-12-04T11:30', user: null });
    const before = (await data.units.fetchById(1))!;
    await expect(
      data.transactions.required(async () => {
        await data.units.save({ ...before, name: 'Changed' });
        throw new Error('failed midway');
      }),
    ).rejects.toThrow('failed midway');
    expect((await journal.size()).changes).toBe(0);
    await data.transactions.required(() => data.units.save({ ...before, name: 'Committed' }));
    const { changes } = await journal.load();
    expect(changes).toEqual([{ collection: 'units', key: 1, value: expect.objectContaining({ name: 'Committed' }) }]);
  });
});
