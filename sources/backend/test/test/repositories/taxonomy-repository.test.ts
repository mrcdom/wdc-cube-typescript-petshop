/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of the species, breeds, units, vaccines and file records (on each SQL database): the species' insertion order
 * and their breeds as a collection, the translatable texts, the vaccines' ordering, writes and delete guards.
 */
import { describe, expect, it } from 'vitest';
import {
  BreedCriteria,
  fetchAll,
  FileRecordCriteria,
  SpeciesCriteria,
  UnitCriteria,
  VaccineCriteria,
  VaccineOrderBy,
  type FileRecord,
  type Vaccine,
} from 'petshop-backend-domain';
import { InvalidRequestException } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

describe('SpeciesRepository and BreedRepository', () => {
  it("species in insertion order, each with its breeds (a collection filtered by the breeds' conditions)", async () => {
    const { as } = await openRepo();
    const projection = { id: PV.str, name: PV.str, breeds: PV.singletonList({ id: PV.i64, group: PV.str, species: { id: PV.str } }) };
    const species = await fetchAll(as('pt-BR').species, new SpeciesCriteria().withProjection(projection));
    expect(species[0]!.id).toBe('dog');
    for (const s of species) {
      expect(s.breeds!.every((b) => b.species?.id === s.id)).toBe(true);
      expect(s.breeds!.length).toBe(await as('pt-BR').breeds.count(new BreedCriteria().speciesId().eq(s.id!)));
    }
    const group = species[0]!.breeds![0]!.group!;
    const filtered = await as('pt-BR').species.fetch(
      new SpeciesCriteria()
        .speciesId()
        .eq('dog')
        .withProjection({ id: PV.str, breeds: PV.singletonList({ id: PV.i64, group: PV.str }, new BreedCriteria().group().eq(group)) }),
      0,
      1,
    );
    expect(filtered[0]!.breeds!.every((b) => b.group === group)).toBe(true);
    // the text criterion compares in the request's language
    const en = (await as('en-US').species.fetchById('dog'))!.name!;
    const pt = (await as('pt-BR').species.fetchById('dog'))!.name!;
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq(pt))).toBe(1);
    expect(await as('pt-BR').species.count(new SpeciesCriteria().name().eq(en))).toBe(en === pt ? 1 : 0);
  });

  it('a breed in pt-BR: the pt column on update; a new one writes pt and the default', async () => {
    const { as } = await openRepo();
    const [pt, it_] = [as('pt-BR'), as('it-IT')];
    const breed = (await pt.breeds.fetchById(1))!;
    const italian = (await it_.breeds.fetchById(1))!.name;
    await pt.transactions.required(() => pt.breeds.update({ ...breed, name: 'Raça nova' }, breed));
    expect((await pt.breeds.fetchById(1))!.name).toBe('Raça nova');
    expect((await it_.breeds.fetchById(1))!.name).toBe(italian);
    const created = { species: { id: 'dog' }, group: 'Grupo', name: 'Nova' };
    await pt.transactions.required(() => pt.breeds.insert(created));
    expect((await it_.breeds.fetchById((created as { id?: number }).id!))!).toMatchObject({ group: 'Grupo', name: 'Nova', species: { id: 'dog' } });
    await expect(pt.breeds.delete(new BreedCriteria())).rejects.toThrow(InvalidRequestException);
  });
});

describe('UnitRepository', () => {
  it('the units with their JSON values; update writes the projected fields that changed', async () => {
    const { repo } = await openRepo();
    const units = await fetchAll(repo.units, new UnitCriteria());
    expect(units.map((u) => u.id)).toEqual([1, 2, 3, 4]);
    const unit = units[0]!;
    expect(unit.hours).toHaveLength(7);
    const changed = { ...unit, holidays: [...unit.holidays!, '2027-12-31'], name: 'Ignored' };
    await repo.transactions.required(() => repo.units.update(changed, unit, { holidays: [] }));
    expect((await repo.units.fetchById(1))!).toMatchObject({ name: unit.name, holidays: changed.holidays });
    await expect(repo.units.delete(new UnitCriteria())).rejects.toThrow(InvalidRequestException);
  });
});

describe('VaccineRepository and FileRecordRepository', () => {
  it('vaccines most recent first (ties by key); insert and update of the next dose', async () => {
    const { repo } = await openRepo();
    const [one] = await repo.vaccines.fetch(new VaccineCriteria().withProjection({ id: PV.i64, pet: { id: PV.i64 } }), 0, 1);
    const petId = one!.pet!.id!;
    const recent = await fetchAll(repo.vaccines, new VaccineCriteria().petId().eq(petId).withOrderBy(VaccineOrderBy.MOST_RECENT_FIRST));
    for (let i = 1; i < recent.length; i++) {
      const [a, b] = [recent[i - 1]!, recent[i]!];
      expect(a.date! > b.date! || (a.date === b.date && a.id! < b.id!)).toBe(true);
    }
    const vaccine: Vaccine = { pet: { id: petId }, name: 'V10', date: TODAY, batch: 'L1', next: '2027-12-04' };
    await repo.transactions.required(() => repo.vaccines.insert(vaccine));
    const stored = (await repo.vaccines.fetchById(vaccine.id!))!;
    expect(stored).toMatchObject({ name: 'V10', next: '2027-12-04' });
    await repo.transactions.required(() => repo.vaccines.update({ ...stored, next: undefined }, stored, { next: PV.str }));
    expect((await repo.vaccines.fetchById(vaccine.id!))!.next).toBeUndefined();
    await expect(repo.vaccines.fetch(new VaccineCriteria().withOrderBy('NAME'), 0, 1)).rejects.toThrow(InvalidRequestException);
    await expect(repo.vaccines.delete(new VaccineCriteria())).rejects.toThrow(InvalidRequestException);
  });

  it('a file record with its uploader (a relation to the users)', async () => {
    const { repo } = await openRepo();
    const file: FileRecord = { name: 'photo.png', type: 'image/png', size: 10, createdAt: `${TODAY}T11:30`, user: { id: 1 } };
    await repo.transactions.required(() => repo.fileRecords.insert(file));
    expect((await repo.fileRecords.fetchById(file.id!, { id: PV.i64, name: PV.str, user: { id: PV.i64, login: PV.str } }))!).toEqual({
      id: file.id,
      name: 'photo.png',
      user: { id: 1, login: 'ana' },
    });
    expect(await repo.fileRecords.count(new FileRecordCriteria().userId().eq(1))).toBe(1);
  });
});
