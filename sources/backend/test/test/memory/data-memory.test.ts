/*
 * O diário da memória: só recebe o que foi confirmado, com o último valor por coleção e chave.
 */
import { describe, expect, it } from 'vitest';
import { MemoryBackend, MemoryJournal } from 'petshop-backend-memory';

describe('diário em memória', () => {
  it('o diário só recebe o que foi confirmado', async () => {
    const journal = new MemoryJournal();
    const backend = new MemoryBackend({ journal, today: () => '2026-12-04' });
    await backend.ready();
    const data = backend.open({ locale: 'pt-BR', today: () => '2026-12-04', now: () => '2026-12-04T11:30', user: null });
    const before = (await data.units.fetchById(1))!;
    await expect(
      data.transactions.required(async () => {
        await data.units.save({ ...before, name: 'Trocado' });
        throw new Error('falhou no meio');
      }),
    ).rejects.toThrow('falhou no meio');
    expect((await journal.size()).changes).toBe(0);
    await data.transactions.required(() => data.units.save({ ...before, name: 'Confirmado' }));
    const { changes } = await journal.load();
    expect(changes).toEqual([{ collection: 'unidades', key: 1, value: expect.objectContaining({ name: 'Confirmado' }) }]);
  });
});
