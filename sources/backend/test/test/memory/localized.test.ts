/*
 * Dados traduzíveis: a visão de cada idioma lê a coluna dele (ou a padrão, em inglês) e grava nela, sem apagar as
 * outras; registro novo vale também para a padrão.
 */
import { describe, expect, it } from 'vitest';
import { generate, SpeciesCriteria, TRANSLATABLE, type CollectionName, type Locale, type PetshopData } from 'petshop-backend-domain';
import { loadSeed, MemoryBackend } from 'petshop-backend-memory';

/** Os dados da semente, com espécies conhecidas; `as(locale)` dá os repositórios num idioma, `stored` a linha guardada. */
const seed = () => {
  const backend = new MemoryBackend();
  const data = generate('2026-12-04');
  loadSeed(backend.tables, {
    ...data,
    especies: [
      { id: 'cao', name: 'Dog', name_pt: 'Cão', name_it: 'Cane' },
      { id: 'gato', name: 'Cat', name_pt: 'Gato' },
    ],
  });
  const as = (locale: Locale): PetshopData => backend.open({ locale, today: () => '2026-12-04', now: () => '2026-12-04T11:30', user: null });
  const stored = <N extends CollectionName>(name: N, key: number | string) => backend.tables[name].get(key);
  return { as, stored };
};

describe('dados traduzíveis', () => {
  it('cada idioma lê a coluna dele, ou a padrão, e não mostra as colunas extras', async () => {
    const { as } = seed();
    expect(await as('en-US').species.fetchById('cao')).toEqual({ id: 'cao', name: 'Dog' });
    expect(await as('pt-BR').species.fetchById('cao')).toEqual({ id: 'cao', name: 'Cão' });
    expect(await as('it-IT').species.fetchById('cao')).toEqual({ id: 'cao', name: 'Cane' });
    // sem italiano: o inglês
    expect((await as('it-IT').species.fetchById('gato'))?.name).toBe('Cat');
    // o critério de texto compara no idioma do contexto
    expect(await as('it-IT').species.count(new SpeciesCriteria().name().eq('Cat'))).toBe(1);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq('Cat'))).toBe(0);
  });

  it('gravar num idioma muda só a coluna dele', async () => {
    const { as, stored } = seed();
    await as('pt-BR').species.update({ id: 'cao', name: 'Cachorro' });
    expect(stored('especies', 'cao')).toEqual({ id: 'cao', name: 'Dog', name_pt: 'Cachorro', name_it: 'Cane' });
    // em inglês, a coluna padrão
    await as('en-US').species.update({ id: 'cao', name: 'Doggo' });
    expect(stored('especies', 'cao')).toEqual({ id: 'cao', name: 'Doggo', name_pt: 'Cachorro', name_it: 'Cane' });
    // regravar sem mudar o texto não copia a reserva para a coluna do idioma
    const italian = as('it-IT').species;
    await italian.save({ ...(await italian.fetchById('gato'))! });
    expect(stored('especies', 'gato')).toEqual({ id: 'gato', name: 'Cat', name_pt: 'Gato' });
  });

  it('registro novo vale para o idioma de quem criou e para o padrão', async () => {
    const { as, stored } = seed();
    const created = await as('it-IT').services.create({
      category: 'banho',
      name: 'Bagno al cioccolato',
      minutes: 30,
      prices: { P: 1, M: 1, G: 1, GG: 1 },
      color: '#000000',
    });
    expect(created.name).toBe('Bagno al cioccolato');
    const row = stored('servicos', created.id)!;
    expect(row.name).toBe('Bagno al cioccolato');
    expect(row.name_it).toBe('Bagno al cioccolato');
    expect(row.name_pt).toBeUndefined();
  });

  it('texto gerado pela API com as colunas é gravado como veio', async () => {
    const { as, stored } = seed();
    await as('pt-BR').species.save({ id: 'ave', name: 'Bird', name_pt: 'Ave', name_it: 'Uccello' } as never);
    expect(stored('especies', 'ave')).toEqual({ id: 'ave', name: 'Bird', name_pt: 'Ave', name_it: 'Uccello' });
    expect((await as('pt-BR').species.fetchById('ave'))?.name).toBe('Ave');
  });

  it('a semente tem os três idiomas em todo campo traduzível', () => {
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
