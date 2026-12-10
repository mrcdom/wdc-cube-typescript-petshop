/*
 * Dados traduzíveis: a visão de cada idioma lê a coluna dele (ou a padrão, em inglês) e grava nela, sem apagar as
 * outras; registro novo vale também para a padrão.
 */
import { describe, expect, it } from 'vitest';
import { generate } from '../src/seed/index';
import { TRANSLATABLE } from '../src/store/localized';
import { Database } from '../src/store/store';
import type { CollectionName } from '../src/store/schema';

const seed = () => {
  const data = generate('2026-12-04');
  return new Database({
    ...data,
    especies: [{ id: 'cao', name: 'Dog', name_pt: 'Cão', name_it: 'Cane' }, { id: 'gato', name: 'Cat', name_pt: 'Gato' }],
  });
};

describe('dados traduzíveis', () => {
  it('cada visão lê a coluna do idioma, ou a padrão, e não mostra as colunas extras', () => {
    const db = seed();
    expect(db.view('en-US').c('especies').get('cao')).toEqual({ id: 'cao', name: 'Dog' });
    expect(db.view('pt-BR').c('especies').get('cao')).toEqual({ id: 'cao', name: 'Cão' });
    expect(db.view('it-IT').c('especies').get('cao')).toEqual({ id: 'cao', name: 'Cane' });
    // sem italiano: o inglês
    expect(db.view('it-IT').c('especies').get('gato')?.name).toBe('Cat');
    expect(db.view('it-IT').c('especies').by('name', 'Cat')).toHaveLength(1);
  });

  it('gravar num idioma muda só a coluna dele', () => {
    const db = seed();
    const pt = db.view('pt-BR');
    pt.patch('especies', 'cao', { name: 'Cachorro' });
    expect(db.c('especies').get('cao')).toEqual({ id: 'cao', name: 'Dog', name_pt: 'Cachorro', name_it: 'Cane' });
    // em inglês, a coluna padrão
    db.view('en-US').patch('especies', 'cao', { name: 'Doggo' });
    expect(db.c('especies').get('cao')).toEqual({ id: 'cao', name: 'Doggo', name_pt: 'Cachorro', name_it: 'Cane' });
    // regravar sem mudar o texto não copia a reserva para a coluna do idioma
    const it_ = db.view('it-IT');
    it_.put('especies', { ...it_.c('especies').get('gato')! });
    expect(db.c('especies').get('gato')).toEqual({ id: 'gato', name: 'Cat', name_pt: 'Gato' });
  });

  it('registro novo vale para o idioma de quem criou e para o padrão', () => {
    const db = seed();
    const created = db.view('it-IT').insert('servicos', { category: 'banho', name: 'Bagno al cioccolato', minutes: 30, prices: { P: 1, M: 1, G: 1, GG: 1 }, color: '#000000' });
    expect(created.name).toBe('Bagno al cioccolato');
    const stored = db.c('servicos').get(created.id)!;
    expect(stored.name).toBe('Bagno al cioccolato');
    expect(stored.name_it).toBe('Bagno al cioccolato');
    expect(stored.name_pt).toBeUndefined();
  });

  it('texto gerado pela API com as colunas é gravado como veio', () => {
    const db = seed();
    db.view('pt-BR').put('especies', { id: 'ave', name: 'Bird', name_pt: 'Ave', name_it: 'Uccello' } as never);
    expect(db.c('especies').get('ave')).toEqual({ id: 'ave', name: 'Bird', name_pt: 'Ave', name_it: 'Uccello' });
    expect(db.view('pt-BR').c('especies').get('ave')?.name).toBe('Ave');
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
