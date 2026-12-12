/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `PetRepository` (on each SQL database): the pedigree through `father`/`mother`, the anyOf groups, the
 * translatable columns, insert/update with the weighings and photos in cascade, delete guards.
 */
import { describe, expect, it } from 'vitest';
import { fetchAll, MedicalNoteCriteria, MedicalNoteOrderBy, Pet, PetCriteria, PetRepository } from 'petshop-backend-domain';
import { InvalidRequestException } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

describe('PetRepository', () => {
  it('the pedigree in one query: father and mother two levels up, the key alone when the projection asks only for it', async () => {
    const { repo } = await openRepo();
    const [child] = await repo.pets.fetch(new PetCriteria().fatherId().isNotNull().motherId().isNotNull().withProjection({ id: PV.i64 }), 0, 1);
    const node = (depth: number): Pet => ({
      id: PV.i64,
      name: PV.str,
      ...(depth > 0 ? { father: node(depth - 1), mother: node(depth - 1) } : { father: { id: PV.i64 } }),
    });
    const pet = (await repo.pets.fetchById(child!.id!, node(2)))!;
    const father = (await repo.pets.fetchById(pet.father!.id!, { id: PV.i64, name: PV.str, father: { id: PV.i64 } }))!;
    expect(pet.father!.name).toBe(father.name);
    expect(pet.father!.father?.id).toBe(father.father?.id);
  });

  it('anyOf: the offspring of a pet (its father or its mother)', async () => {
    const { repo } = await openRepo();
    const [child] = await repo.pets.fetch(
      new PetCriteria()
        .fatherId()
        .isNotNull()
        .withProjection({ id: PV.i64, father: { id: PV.i64 } }),
      0,
      1,
    );
    const parent = child!.father!.id!;
    const offspring = await fetchAll(
      repo.pets,
      new PetCriteria()
        .withAnyOf(new PetCriteria().fatherId().eq(parent), new PetCriteria().motherId().eq(parent))
        .withProjection({ id: PV.i64, father: { id: PV.i64 }, mother: { id: PV.i64 } }),
    );
    expect(offspring.map((p) => p.id)).toContain(child!.id);
    expect(offspring.every((p) => p.father?.id === parent || p.mother?.id === parent)).toBe(true);
  });

  it("translatable columns: read in the request's language; written in its column (a new record also the default)", async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    const [someone] = await pt.pets.fetch(new PetCriteria().withProjection({ id: PV.i64, coat: PV.str }), 0, 1);
    const enCoat = (await en.pets.fetchById(someone!.id!, { id: PV.i64, coat: PV.str }))!.coat;
    expect(someone!.coat).not.toBe(enCoat);
    await pt.transactions.required(() => pt.pets.update({ id: someone!.id, coat: 'Tigrado' }, someone, { coat: PV.str }));
    expect((await pt.pets.fetchById(someone!.id!, { id: PV.i64, coat: PV.str }))!.coat).toBe('Tigrado');
    expect((await en.pets.fetchById(someone!.id!, { id: PV.i64, coat: PV.str }))!.coat).toBe(enCoat);
    // the criterion compares in the language too
    expect(await pt.pets.count(new PetCriteria().petId().eq(someone!.id!).name().isNotNull())).toBe(1);
  });

  it('insert and update with the weighings and photos in cascade', async () => {
    const { repo } = await openRepo();
    const lists = { weights: PV.singletonList({ position: PV.i32, date: PV.str, grams: PV.i32 }), photos: PV.singletonList({ file: { id: PV.i64 } }) };
    const pet: Pet = {
      customer: { id: 1 },
      name: 'Conformance',
      species: { id: 'dog' },
      breed: {},
      size: 'S',
      sex: 'F',
      coat: 'Preto',
      birth: '2024-01-02',
      neutered: false,
      weights: [
        { date: '2025-01-01', grams: 1200 },
        { date: '2025-06-01', grams: 2400 },
      ],
      photos: [{ file: { id: 900 } }],
      mainPhoto: { id: 900 },
      allergies: '',
    };
    await repo.transactions.required(() => repo.pets.insert(pet));
    const read = () => repo.pets.fetchById(pet.id!, { ...PetRepository.newProjection(), ...lists });
    const stored = (await read())!;
    expect(stored.weights!.map((w) => [w.position, w.date, w.grams])).toEqual([
      [1, '2025-01-01', 1200],
      [2, '2025-06-01', 2400],
    ]);
    expect(stored).toMatchObject({ photos: [{ file: { id: 900 } }], mainPhoto: { id: 900 }, birth: '2024-01-02' });
    expect(stored.breed).toBeUndefined();
    // the weighings projected and changed: rewritten; the photos not projected: kept
    await repo.transactions.required(() =>
      repo.pets.update({ ...stored, weights: [{ date: '2025-09-09', grams: 3000 }], photos: [] }, stored, { weights: lists.weights }),
    );
    expect((await read())!).toMatchObject({ weights: [{ position: 1, date: '2025-09-09', grams: 3000 }], photos: [{ file: { id: 900 } }] });
    // null values: the birth and the main photo cleared when projected
    const current = (await read())!;
    await repo.transactions.required(() => repo.pets.update({ ...current, birth: undefined, mainPhoto: {} }, current, PetRepository.newProjection()));
    const cleared = (await read())!;
    expect(cleared.birth).toBeUndefined();
    expect(cleared.mainPhoto).toBeUndefined();
  });

  it('delete: refused without a criterion; with one, takes the weighings and photos along', async () => {
    const { repo } = await openRepo();
    await expect(repo.pets.delete(new PetCriteria())).rejects.toThrow(InvalidRequestException);
    const pet: Pet = {
      customer: { id: 1 },
      name: 'Gone',
      species: { id: 'cat' },
      size: 'S',
      sex: 'M',
      coat: '',
      neutered: true,
      weights: [{ date: TODAY, grams: 4000 }],
      photos: [{ file: { id: 901 } }],
      allergies: '',
    };
    await repo.transactions.required(() => repo.pets.insert(pet));
    expect(await repo.transactions.required(() => repo.pets.delete(new PetCriteria().petId().eq(pet.id!)))).toBe(1);
    expect(await repo.pets.fetchById(pet.id!)).toBeNull();
  });

  it("a pet's medical notes, most recent first, with the author's name (a relation to the users)", async () => {
    const { repo } = await openRepo();
    const [note] = await repo.medicalNotes.fetch(new MedicalNoteCriteria().withProjection({ id: PV.i64, pet: { id: PV.i64 } }), 0, 1);
    const pet = (await repo.pets.fetchById(note!.pet!.id!, {
      id: PV.i64,
      medicalNotes: PV.singletonList(
        { id: PV.i64, date: PV.str, vet: { id: PV.i64, name: PV.str } },
        new MedicalNoteCriteria().withOrderBy(MedicalNoteOrderBy.MOST_RECENT_FIRST),
      ),
    }))!;
    const dates = pet.medicalNotes!.map((n) => n.date!);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(pet.medicalNotes!.every((n) => !!n.vet?.name)).toBe(true);
  });
});
