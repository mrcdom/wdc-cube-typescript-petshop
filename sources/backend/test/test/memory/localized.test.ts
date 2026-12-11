/*
 * Translatable data: each language's view reads its own column (or the default, in English) and writes to it, without
 * erasing the others; a new record also applies to the default.
 */
import { describe, expect, it } from 'vitest';
import { SpeciesCriteria, TRANSLATABLE, type CollectionName, type Locale, type PetshopRepo } from 'petshop-backend-domain';
import { generate } from 'petshop-backend-seed';
import { loadSeed, MemoryBackend } from 'petshop-backend-memory';

/** The seed data, with known species; `as(locale)` gives the repositories in a language, `stored` the stored row. */
const seed = () => {
  const backend = new MemoryBackend();
  const data = generate('2026-12-04');
  loadSeed(backend.db, {
    ...data,
    species: [
      { id: 'dog', name: 'Dog', name_pt: 'Cão', name_it: 'Cane' },
      { id: 'cat', name: 'Cat', name_pt: 'Gato' },
    ],
  });
  const as = (locale: Locale): PetshopRepo => backend.open({ locale, today: () => '2026-12-04', now: () => '2026-12-04T11:30', user: null });
  const stored = <N extends CollectionName>(name: N, key: number | string) => backend.tables[name].get(key);
  return { as, stored };
};

describe('translatable data', () => {
  it('each language reads its own column, or the default, and does not show the extra columns', async () => {
    const { as } = seed();
    expect(await as('en-US').species.fetchById('dog')).toEqual({ id: 'dog', name: 'Dog' });
    expect(await as('pt-BR').species.fetchById('dog')).toEqual({ id: 'dog', name: 'Cão' });
    expect(await as('it-IT').species.fetchById('dog')).toEqual({ id: 'dog', name: 'Cane' });
    // no Italian: the English one
    expect((await as('it-IT').species.fetchById('cat'))?.name).toBe('Cat');
    // the text criterion compares in the context language
    expect(await as('it-IT').species.count(new SpeciesCriteria().name().eq('Cat'))).toBe(1);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq('Cat'))).toBe(0);
  });

  it('saving in one language changes only its column', async () => {
    const { as, stored } = seed();
    await as('pt-BR').species.update({ id: 'dog', name: 'Cachorro' });
    expect(stored('species', 'dog')).toEqual({ id: 'dog', name: 'Dog', name_pt: 'Cachorro', name_it: 'Cane' });
    // in English, the default column
    await as('en-US').species.update({ id: 'dog', name: 'Doggo' });
    expect(stored('species', 'dog')).toEqual({ id: 'dog', name: 'Doggo', name_pt: 'Cachorro', name_it: 'Cane' });
    // resaving without changing the text does not copy the fallback into the language column
    const italian = as('it-IT').species;
    const cat = (await italian.fetchById('cat'))!;
    expect(await italian.update({ ...cat }, cat)).toBe(false);
    expect(stored('species', 'cat')).toEqual({ id: 'cat', name: 'Cat', name_pt: 'Gato' });
    // a new record applies to the creator's language and to the default
    await as('pt-BR').species.insert({ id: 'bird', name: 'Ave' });
    expect(stored('species', 'bird')).toEqual({ id: 'bird', name: 'Ave', name_pt: 'Ave' });
  });

  it("a new record applies to the creator's language and to the default", async () => {
    const { as, stored } = seed();
    const created = await as('it-IT').services.create({
      category: 'bath',
      name: 'Bagno al cioccolato',
      minutes: 30,
      prices: { S: 1, M: 1, L: 1, XL: 1 },
      color: '#000000',
    });
    expect(created.name).toBe('Bagno al cioccolato');
    const row = stored('services', created.id)!;
    expect(row.name).toBe('Bagno al cioccolato');
    expect(row.name_it).toBe('Bagno al cioccolato');
    expect(row.name_pt).toBeUndefined();
  });

  it('text produced by the API with the columns is saved as it came (generic repository)', async () => {
    const { as, stored } = seed();
    const service = (await as('pt-BR').services.fetchById(1))!;
    await as('pt-BR').services.save({ ...service, name: 'Bath', name_pt: 'Banho', name_it: 'Bagno' } as never);
    expect(stored('services', 1)).toMatchObject({ name: 'Bath', name_pt: 'Banho', name_it: 'Bagno' });
    expect((await as('pt-BR').services.fetchById(1))?.name).toBe('Banho');
  });

  it('the seed has the three languages in every translatable field', () => {
    const data = generate('2026-12-04') as unknown as Record<CollectionName, Record<string, unknown>[]>;
    const missing: string[] = [];
    for (const [name, fields] of Object.entries(TRANSLATABLE) as [CollectionName, string[]][]) {
      for (const record of data[name]) {
        for (const spec of fields) {
          const [, list, inner] = /^(\w+)\[\]\.(\w+)$/.exec(spec) ?? [];
          const owners = list ? ((record[list] as Record<string, unknown>[] | undefined) ?? []) : [record];
          const field = inner ?? spec;
          for (const owner of owners) {
            const value = owner[field];
            const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
            if (empty) continue;
            if (owner[`${field}_pt`] === undefined || owner[`${field}_it`] === undefined) missing.push(`${name}.${spec}`);
          }
        }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
