/*
 * Ajudantes comuns: `sharedData` (sobre os repositórios) dá os mesmos resultados de `legacyShared` (sobre `Store`),
 * na semente e nos três idiomas. E o cache (`memo`) guarda só com carimbo de versão.
 */
import { describe, expect, it } from 'vitest';
import { generate, legacyShared as old, LOCALES, sharedData as neo, type PetshopData } from 'petshop-core';
import { loadSeed, MemoryBackend } from 'petshop-data-memory';

const TODAY = '2026-12-04';

const seeded = () => {
  const backend = new MemoryBackend();
  loadSeed(backend.tables, generate(TODAY));
  return (locale: (typeof LOCALES)[number]): PetshopData => backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
};

/** Amostra: os primeiros, alguns do meio e o último. */
const sample = <T>(all: readonly T[]): T[] => [...new Set([0, 1, 2, 7, Math.floor(all.length / 2), all.length - 1].filter((i) => i < all.length).map((i) => all[i]!))];

describe('shared-data.ts × shared.ts', () => {
  const open = seeded();
  for (const locale of LOCALES) {
    it(`mesmos resultados em ${locale}`, async () => {
      const data = open(locale);
      const db = data.legacy;
      for (const c of sample(db.c('tutores').all())) {
        expect(await neo.customerRow(data, c, TODAY)).toEqual(old.customerRow(db, c, TODAY));
        expect(await neo.situationOf(data, c, TODAY)).toEqual(old.situationOf(db, c, TODAY));
      }
      expect(await neo.lastActivity(data, TODAY)).toEqual(old.lastActivity(db, TODAY));
      for (const p of sample(db.c('pets').all())) expect(await neo.petRow(data, p)).toEqual(old.petRow(db, p));
      for (const v of sample(db.c('atendimentos').all())) expect(await neo.visitRow(data, v)).toEqual(old.visitRow(db, v));
      for (const u of [...sample(db.c('usuarios').all()).map((u) => u.id), 0, null, 9999]) expect(await neo.userName(data, u)).toBe(old.userName(db, u));
      for (const c of sample(db.c('categorias').all())) {
        expect(await neo.categoryPath(data, c.id)).toEqual(old.categoryPath(db, c.id));
        expect(await neo.categoryAndDescendants(data, c.id)).toEqual(old.categoryAndDescendants(db, c.id));
      }
      for (const p of sample(db.c('produtos').all())) {
        expect(await neo.productRow(data, p)).toEqual(old.productRow(db, p));
        expect(await neo.productRow(data, p, 1)).toEqual(old.productRow(db, p, 1));
        expect(await neo.stockOf(data, p, 2)).toEqual(old.stockOf(db, p, 2));
      }
      for (const s of sample(db.c('vendas').all())) {
        expect(await neo.saleRow(data, s)).toEqual(old.saleRow(db, s));
        for (const item of s.items) expect(await neo.itemName(data, item)).toBe(old.itemName(db, item));
      }
    });
  }
});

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

  it('sem version() (como no SQL), não guarda', async () => {
    const data = seeded()('pt-BR');
    let runs = 0;
    const compute = async () => ++runs;
    const unversioned = {};
    await neo.memo(data, 'k', [data.pets, unversioned], compute);
    expect(await neo.memo(data, 'k', [data.pets, unversioned], compute)).toBe(2);
  });
});
