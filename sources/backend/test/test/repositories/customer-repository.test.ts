/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `CustomerRepository` (on each SQL database): projections at several depths, relations, the conditions of
 * the pets reused in a customer's collection, ordering, paging, insert/update with projection and the phones in
 * cascade, delete guards.
 */
import { describe, expect, it } from 'vitest';
import { Customer, CustomerCriteria, CustomerRepository, fetchAll, PetCriteria, VaccineCriteria, VaccineOrderBy } from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

/** A customer with pets of more than one species (seed data). */
async function customerWithMixedPets(repo: Awaited<ReturnType<typeof openRepo>>['repo']): Promise<Customer> {
  const all = await fetchAll(
    repo.customers,
    new CustomerCriteria().withProjection({ id: PV.i64, pets: PV.singletonList({ id: PV.i64, species: { id: PV.str } }) }),
  );
  const found = all.find((c) => new Set((c.pets ?? []).map((p) => p.species?.id)).size > 1);
  if (!found) throw new Error('no customer with pets of two species in the seed');
  return found;
}

describe('CustomerRepository', () => {
  it('newProjection: the scalar fields and the keys of the relations; fetchById with it and with a projection', async () => {
    const { repo } = await openRepo();
    const customer = (await repo.customers.fetchById(1))!;
    // customer 1 was referred by nobody: a null key reads as no relation
    expect(Object.keys(customer).sort()).toEqual(
      Object.keys(CustomerRepository.newProjection())
        .filter((k) => k !== 'referredBy')
        .sort(),
    );
    expect(customer.unit).toEqual({ id: expect.any(Number) });
    const named = (await repo.customers.fetchById(1, { id: PV.i64, name: PV.str }))!;
    expect(named).toEqual({ id: 1, name: customer.name });
    expect(await repo.customers.fetchById(999_999)).toBeNull();
  });

  it('projections at several depths: unit, phones, pets with species and breed, and their vaccines', async () => {
    const { repo } = await openRepo();
    const deep: Customer = {
      id: PV.i64,
      name: PV.str,
      unit: { id: PV.i64, name: PV.str },
      phones: PV.singletonList({ position: PV.i32, phone: PV.str }),
      pets: PV.singletonList({
        id: PV.i64,
        name: PV.str,
        species: { id: PV.str, name: PV.str },
        breed: { id: PV.i64, name: PV.str, species: { id: PV.str, name: PV.str } },
        vaccines: PV.singletonList({ id: PV.i64, date: PV.str }, new VaccineCriteria().withOrderBy(VaccineOrderBy.MOST_RECENT_FIRST)).withLimit(2),
      }),
    };
    const customers = await repo.customers.fetch(new CustomerCriteria().withProjection(deep), 0, 50);
    expect(customers).toHaveLength(50);
    for (const c of customers) {
      expect(c.unit?.name).toBe((await repo.units.fetchById(c.unit!.id!))!.name);
      expect(c.phones!.map((p) => p.position)).toEqual(c.phones!.map((_, i) => i + 1));
      const pets = await fetchAll(repo.pets, new PetCriteria().customerId().eq(c.id!).withProjection({ id: PV.i64, name: PV.str }));
      expect((c.pets ?? []).map((p) => p.id)).toEqual(pets.map((p) => p.id));
      for (const pet of c.pets ?? []) {
        expect(pet.species?.name).toBe((await repo.species.fetchById(pet.species!.id!))!.name);
        if (pet.breed?.id != null) expect(pet.breed.species?.id).toBe(pet.species?.id);
        const vaccines = await fetchAll(repo.vaccines, new VaccineCriteria().petId().eq(pet.id!).withOrderBy(VaccineOrderBy.MOST_RECENT_FIRST));
        expect((pet.vaccines ?? []).map((v) => v.id)).toEqual(vaccines.slice(0, 2).map((v) => v.id));
      }
    }
  });

  it("the pets' conditions filter a customer's pets (the collection carries a PetCriteria)", async () => {
    const { repo } = await openRepo();
    const mixed = await customerWithMixedPets(repo);
    const species = mixed.pets![0]!.species!.id!;
    const [only] = await repo.customers.fetch(
      new CustomerCriteria()
        .customerId()
        .eq(mixed.id!)
        .withProjection({ id: PV.i64, pets: PV.singletonList({ id: PV.i64, species: { id: PV.str } }, new PetCriteria().speciesId().eq(species)) }),
      0,
      1,
    );
    expect(only!.pets!.length).toBeGreaterThan(0);
    expect(only!.pets!.every((p) => p.species?.id === species)).toBe(true);
    expect(only!.pets!.length).toBeLessThan(mixed.pets!.length);
  });

  it('relations: the referrer (a customer) and, from the pet, its customer', async () => {
    const { repo } = await openRepo();
    const [referred] = await repo.customers.fetch(
      new CustomerCriteria()
        .referredBy()
        .isNotNull()
        .withProjection({ id: PV.i64, referredBy: { id: PV.i64, name: PV.str } }),
      0,
      1,
    );
    expect(referred!.referredBy!.name).toBe((await repo.customers.fetchById(referred!.referredBy!.id!, { id: PV.i64, name: PV.str }))!.name);
    const [pet] = await repo.pets.fetch(new PetCriteria().withProjection({ id: PV.i64, customer: { id: PV.i64, name: PV.str, unit: { id: PV.i64 } } }), 0, 1);
    const owner = (await repo.customers.fetchById(pet!.customer!.id!))!;
    expect(pet!.customer).toEqual({ id: owner.id, name: owner.name, unit: owner.unit });
  });

  it('ordering (balance, then the key), paging and the RowCap', async () => {
    const { repo } = await openRepo();
    const criteria = () => new CustomerCriteria().on(TODAY).withOrderBy('balance:desc').withProjection({ id: PV.i64, balance: PV.i32 });
    const all = await fetchAll(repo.customers, criteria());
    expect(all.length).toBe(await repo.customers.count(new CustomerCriteria()));
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1]!, all[i]!];
      expect(a.balance! > b.balance! || (a.balance === b.balance && a.id! < b.id!)).toBe(true);
    }
    expect((await repo.customers.fetch(criteria(), 1500, 30)).map((c) => c.id)).toEqual(all.slice(1500, 1530).map((c) => c.id));
    const page = await repo.customers.fetchPage(criteria(), 3, 25);
    expect(page.items.map((c) => c.id)).toEqual(all.slice(75, 100).map((c) => c.id));
    await expect(repo.customers.fetch(criteria())).rejects.toThrow(InvalidRequestException);
    await expect(repo.customers.fetch(criteria(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
  });

  it('fetchAndCount: the slice of fetch and the total of count in one read, a slice past the last row included', async () => {
    const { repo } = await openRepo();
    // prettier-ignore
    const criteria = () => new CustomerCriteria()
      .on(TODAY)
      .situation().eq('debtor')
      .withOrderBy('createdAt:desc')
      .withProjection({ id: PV.i64, createdAt: PV.str, situation: 'active' });
    const total = await repo.customers.count(criteria());
    expect(total).toBeGreaterThan(0);
    for (const offset of [0, 25, total, total + 50]) {
      const counted = await repo.customers.fetchAndCount(criteria(), offset, 25);
      expect(counted, `${offset}`).toEqual({ items: await repo.customers.fetch(criteria(), offset, 25), totalItems: total });
    }
    await expect(repo.customers.fetchAndCount(criteria(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
  });

  it('derived fields: the pet count and the situation agree with the criteria', async () => {
    const { repo } = await openRepo();
    const customers = await repo.customers.fetch(new CustomerCriteria().on(TODAY).withProjection({ id: PV.i64, petCount: PV.i32, situation: 'active' }), 0, 40);
    for (const c of customers) {
      expect(c.petCount).toBe(await repo.pets.count(new PetCriteria().customerId().eq(c.id!)));
      expect(await repo.customers.count(new CustomerCriteria().on(TODAY).customerId().eq(c.id!).situation().eq(c.situation!))).toBe(1);
    }
  });

  it('insert with the phones in cascade; update writes only the projected fields that changed', async () => {
    const { repo } = await openRepo();
    const phones = PV.singletonList({ phone: PV.str });
    const created: Customer = {
      name: 'Conformance Customer',
      cpf: '52998224725',
      phones: [{ phone: '11911112222' }, { phone: '1133334444' }],
      email: 'conformance@example.com',
      cep: '',
      address: '',
      referredBy: {},
      marketing: false,
      balance: 0,
      createdAt: `${TODAY}T11:30`,
      unit: { id: 2 },
    };
    await repo.transactions.required(() => repo.customers.insert(created));
    expect(created.id).toBeGreaterThan(2400);
    const read = () => repo.customers.fetchById(created.id!, { ...CustomerRepository.newProjection(), phones });
    const stored = (await read())!;
    expect(stored.phones!.map((p) => p.phone)).toEqual(['11911112222', '1133334444']);
    expect(stored.referredBy).toBeUndefined();
    // projection with the name only: the phones of the new bean are not written
    const renamed = { ...stored, name: 'Renamed', phones: [{ phone: '11900000000' }] };
    expect(await repo.transactions.required(() => repo.customers.update(renamed, stored, { name: PV.str }))).toBe(true);
    expect((await read())!).toMatchObject({ name: 'Renamed', phones: stored.phones });
    // nothing changed: nothing written
    const again = (await read())!;
    expect(await repo.transactions.required(() => repo.customers.update({ ...again }, again, { name: PV.str, phones }))).toBe(false);
    // the phones projected and changed: rewritten
    await repo.transactions.required(() => repo.customers.update({ ...again, phones: [{ phone: '21955556666' }] }, again, { phones }));
    expect((await read())!.phones).toEqual([{ phone: '21955556666' }]);
    // a rolled back insert leaves nothing behind
    const lost: Customer = { ...created, id: undefined, cpf: '11144477735' };
    await expect(
      repo.transactions.required(async () => {
        await repo.customers.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.customers.fetchById(lost.id!)).toBeNull();
  });

  it('delete: refused without a criterion; with one, takes the phones along', async () => {
    const { repo } = await openRepo();
    await expect(repo.customers.delete(new CustomerCriteria())).rejects.toThrow(InvalidRequestException);
    const created: Customer = {
      name: 'To delete',
      cpf: '52998224725',
      phones: [{ phone: '11911112222' }],
      email: '',
      cep: '',
      address: '',
      marketing: false,
      balance: 0,
      createdAt: `${TODAY}T11:30`,
      unit: { id: 1 },
    };
    await repo.transactions.required(() => repo.customers.insert(created));
    expect(await repo.transactions.required(() => repo.customers.delete(new CustomerCriteria().customerId().eq(created.id!)))).toBe(1);
    expect(await repo.customers.fetchById(created.id!)).toBeNull();
  });

  it("projection check: the pets of a customer do not bring the customer's pets again", async () => {
    const { repo } = await openRepo();
    const loop: Customer = { id: PV.i64, pets: PV.singletonList({ id: PV.i64, customer: { id: PV.i64, pets: PV.singletonList({ id: PV.i64 }) } }) };
    await expect(repo.customers.fetch(new CustomerCriteria().withProjection(loop), 0, 1)).rejects.toThrow(InvalidRequestException);
  });
});
