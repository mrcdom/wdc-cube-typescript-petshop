/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The text search of the lists in the query (`search().words(q)`: folded patterns, migration 5), on each SQL
 * database, against the rule the services used to apply over every row (the oracle: the texts of each row joined,
 * `normalize`d, and every word a substring of them): customers (name, CPF, e-mail, phones), suppliers (name, CNPJ,
 * contacts), pets (name, customer, breed and species in the language) and sales (number, customer, seller). Words
 * that only match across two fields, accents and case on either side, `%` and `_` taken literally.
 */
import { describe, expect, it } from 'vitest';
import { CustomerCriteria, fetchAll, PetCriteria, SaleCriteria, SupplierCriteria } from 'petshop-backend-domain';
import { normalize } from 'petshop-backend-domain/util/text';
import { openRepo, PV } from './support';

/** The keys whose text holds every word of `q` (the services' former rule), sorted. */
function oracle<T extends { id?: number | null }>(rows: readonly T[], textOf: (row: T) => string, q: string): number[] {
  const words = normalize(q).split(' ').filter(Boolean);
  return rows
    .filter((row) => {
      const text = normalize(textOf(row));
      return words.every((w) => text.includes(w));
    })
    .map((row) => row.id!)
    .sort((a, b) => a - b);
}

const ids = (rows: readonly { id?: number | null }[]) => rows.map((r) => r.id!).sort((a, b) => a - b);

/** The first word of a text, with its accents (the search folds them). */
const firstWord = (text: string | null | undefined) => (text ?? '').split(/\s+/)[0]!;

describe('the search of the lists in the query (folded patterns)', () => {
  it('customers: each word in the name, the CPF, the e-mail or a phone', async () => {
    const { repo } = await openRepo();
    // prettier-ignore
    const all = await fetchAll(repo.customers, new CustomerCriteria()
      .withProjection({ id: PV.i64, name: PV.str, cpf: PV.str, email: PV.str, phones: PV.singletonList({ phone: PV.str }) }));
    const textOf = (c: (typeof all)[number]) => `${c.name} ${c.cpf} ${c.email} ${(c.phones ?? []).map((p) => p.phone).join(' ')}`;
    const sample = all.find((c) => (c.phones?.length ?? 0) > 0 && /[^\x20-\x7e]/.test(c.name ?? ''))!;
    const queries = [
      firstWord(sample.name).toUpperCase(),
      normalize(firstWord(sample.name)),
      // a word of the name and a piece of a phone: they only match across two fields
      `${firstWord(sample.name)} ${sample.phones![0]!.phone!.slice(-4)}`,
      sample.cpf!.slice(4, 11),
      sample.email!.slice(0, sample.email!.indexOf('@') + 2),
      // extra spaces, the last name in capitals
      `  ${firstWord(sample.name)}   ${sample.name!.split(' ').at(-1)!.toUpperCase()} `,
      '%',
      'a_b',
      'zzzzzz',
    ];
    for (const q of queries) {
      const found = await fetchAll(repo.customers, new CustomerCriteria().search().words(q).withProjection({ id: PV.i64 }));
      expect(ids(found), q).toEqual(oracle(all, textOf, q));
    }
    expect((await fetchAll(repo.customers, new CustomerCriteria().search().words(queries[2]))).length).toBeGreaterThan(0);
  });

  it('suppliers: each word in the name, the CNPJ or a contact name', async () => {
    const { repo } = await openRepo();
    // prettier-ignore
    const all = await fetchAll(repo.suppliers, new SupplierCriteria()
      .withProjection({ id: PV.i64, name: PV.str, cnpj: PV.str, contacts: PV.singletonList({ name: PV.str }) }));
    const textOf = (s: (typeof all)[number]) => `${s.name} ${s.cnpj} ${(s.contacts ?? []).map((c) => c.name).join(' ')}`;
    const sample = all.find((s) => (s.contacts?.length ?? 0) > 0)!;
    for (const q of [
      firstWord(sample.contacts![0]!.name),
      `${firstWord(sample.name)} ${firstWord(sample.contacts![0]!.name)}`,
      sample.cnpj!.slice(0, 6),
      'zzzzzz',
    ]) {
      const found = await fetchAll(repo.suppliers, new SupplierCriteria().search().words(q).withProjection({ id: PV.i64 }));
      expect(ids(found), q).toEqual(oracle(all, textOf, q));
    }
  });

  it("pets: each word in the name, the customer's, the breed's or the species' name, in the language", async () => {
    const { as } = await openRepo();
    for (const [locale, queries] of [
      ['pt-BR', ['cão', 'GATO', 'retriever']],
      ['en-US', ['dog', 'DOG golden']],
      ['it-IT', ['cane', 'gatto']],
    ] as const) {
      const repo = as(locale);
      // prettier-ignore
      const all = await fetchAll(repo.pets, new PetCriteria()
        .withProjection({ id: PV.i64, name: PV.str, customer: { id: PV.i64, name: PV.str }, breed: { id: PV.i64, name: PV.str }, species: { id: PV.str, name: PV.str } }));
      const textOf = (p: (typeof all)[number]) => `${p.name} ${p.customer?.name ?? ''} ${p.breed?.name ?? ''} ${p.species?.name ?? ''}`;
      const sample = all.find((p) => p.breed)!;
      for (const q of [...queries, `${firstWord(sample.name)} ${firstWord(sample.customer!.name)}`]) {
        const found = await fetchAll(repo.pets, new PetCriteria().search().words(q).withProjection({ id: PV.i64 }));
        expect(ids(found), `${locale} ${q}`).toEqual(oracle(all, textOf, q));
      }
    }
  });

  it("sales: each word in the number, the customer's or the seller's name", async () => {
    const { repo } = await openRepo();
    const ofUnit = () => new SaleCriteria().unitId().eq(1);
    // prettier-ignore
    const all = await fetchAll(repo.sales, ofUnit()
      .withProjection({ id: PV.i64, customer: { id: PV.i64, name: PV.str }, seller: { id: PV.i64, name: PV.str } }));
    const textOf = (s: (typeof all)[number]) => `${s.id} ${s.customer?.name ?? ''} ${s.seller?.name ?? ''}`;
    const sample = all.find((s) => s.customer)!;
    for (const q of ['12', firstWord(sample.seller!.name), `${firstWord(sample.customer!.name)} ${firstWord(sample.seller!.name)}`, 'zzzzzz']) {
      const found = await fetchAll(repo.sales, ofUnit().search().words(q).withProjection({ id: PV.i64 }));
      expect(ids(found), q).toEqual(oracle(all, textOf, q));
    }
  });
});
