/*
 * Stand-in names for records that no longer exist come from the API catalog, in the request's language.
 */
import { describe, expect, it } from 'vitest';
import { LOCALES, type PetshopRepo } from 'petshop-backend-domain';
import { generate } from 'petshop-backend-seed';
import { sharedData } from 'petshop-backend-resources';
import { loadSeed, MemoryBackend } from 'petshop-backend-memory';

const TODAY = '2026-12-04';

const seeded = () => {
  const backend = new MemoryBackend();
  loadSeed(backend.db, generate(TODAY));
  return (locale: (typeof LOCALES)[number]): PetshopRepo => backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
};

const EXPECTED = {
  'pt-BR': { product: '(produto excluído)', service: '(serviço excluído)', pet: '(excluído)' },
  'en-US': { product: '(deleted product)', service: '(deleted service)', pet: '(deleted)' },
  'it-IT': { product: '(prodotto eliminato)', service: '(servizio eliminato)', pet: '(eliminato)' },
} as const;

describe('fallback names', () => {
  const open = seeded();
  for (const locale of LOCALES) {
    it(`deleted product, service and pet in ${locale}`, async () => {
      const repo = open(locale);
      const missing = 999_999;
      // an item whose product or service is gone comes without the relation
      expect(sharedData.saleItemName({ kind: 'product', refId: missing }, locale)).toBe(EXPECTED[locale].product);
      expect(sharedData.saleItemName({ kind: 'service', refId: missing }, locale)).toBe(EXPECTED[locale].service);
      const visit = (await repo.visits.fetchById(1, sharedData.visitRowProjection()))!;
      const row = sharedData.visitRowOf({ ...visit, pet: { id: missing } }, locale);
      expect(row.petName).toBe(EXPECTED[locale].pet);
    });
  }
});
