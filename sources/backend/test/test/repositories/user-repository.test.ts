/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `UserRepository` and `PasswordRepository` (on each SQL database): projections with the units (child table)
 * and their units, the criteria (the units' one over the child table), ordering, paging and the RowCap, insert/update
 * with projection and the units in cascade, rollback, delete guards, the projection check; the password by the user's
 * key, with the user as a relation.
 */
import { describe, expect, it } from 'vitest';
import { fetchAll, MedicalNoteCriteria, PasswordCriteria, PasswordRepository, UserCriteria, UserRepository, type User } from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { openRepo, PV } from './support';

const units = PV.singletonList({ position: PV.i32, unit: { id: PV.i64 } });

describe('UserRepository', () => {
  it('newProjection: the scalar fields, no lists; fetchById with it and with a projection', async () => {
    const { repo } = await openRepo();
    const ana = (await repo.users.fetchById(1))!;
    expect(Object.keys(ana).sort()).toEqual(Object.keys(UserRepository.newProjection()).sort());
    expect(ana).toMatchObject({ id: 1, login: 'ana', profile: 'manager' });
    expect((await repo.users.fetchById(1, { id: PV.i64, name: PV.str }))!).toEqual({ id: 1, name: ana.name });
    expect(await repo.users.fetchById(999_999)).toBeNull();
  });

  it("projections at depth: the units in order, each unit's name and the way back to the user", async () => {
    const { repo } = await openRepo();
    const deep: User = {
      id: PV.i64,
      login: PV.str,
      units: PV.singletonList({ position: PV.i32, unit: { id: PV.i64, name: PV.str }, user: { id: PV.i64, login: PV.str } }),
    };
    const users = await fetchAll(repo.users, new UserCriteria().withProjection(deep));
    expect(users).toHaveLength(24);
    for (const u of users) {
      expect(u.units!.length).toBeGreaterThan(0);
      expect(u.units!.map((x) => x.position)).toEqual(u.units!.map((_, i) => i + 1));
      for (const x of u.units!) {
        expect(x.unit?.name).toBe((await repo.units.fetchById(x.unit!.id!))!.name);
        expect(x.user).toEqual({ id: u.id, login: u.login });
      }
    }
  });

  it('criteria: the unit (over the child table), the profile, the login and the anyOf groups', async () => {
    const { repo } = await openRepo();
    const all = await fetchAll(repo.users, new UserCriteria().withProjection({ id: PV.i64, profile: 'manager', units }));
    const atUnit3 = all.filter((u) => u.units!.some((x) => x.unit?.id === 3)).map((u) => u.id);
    expect(atUnit3.length).toBeGreaterThan(0);
    const fetched = await fetchAll(repo.users, new UserCriteria().unitId().eq(3).withProjection({ id: PV.i64 }));
    expect(fetched.map((u) => u.id)).toEqual(atUnit3);
    const vets = all.filter((u) => u.profile === 'veterinarian' && u.units!.some((x) => x.unit?.id === 3 || x.unit?.id === 4));
    expect(await repo.users.count(new UserCriteria().unitId().in([3, 4]).profile().eq('veterinarian'))).toBe(vets.length);
    const either = await fetchAll(repo.users, new UserCriteria().withAnyOf(new UserCriteria().login().eq('ana'), new UserCriteria().login().eq('davi')));
    expect(either.map((u) => u.login)).toEqual(['ana', 'davi']);
  });

  it("the users' mapping read through a relation: a medical note's vet", async () => {
    const { repo } = await openRepo();
    const projection = { id: PV.i64, name: PV.str, profile: 'manager' } as const;
    const [note] = await repo.medicalNotes.fetch(new MedicalNoteCriteria().withProjection({ id: PV.i64, vet: projection }), 0, 1);
    expect(note!.vet).toEqual(await repo.users.fetchById(note!.vet!.id!, projection));
  });

  it('ordering by key, paging and the RowCap', async () => {
    const { repo } = await openRepo();
    const ids = (await fetchAll(repo.users, new UserCriteria().withProjection({ id: PV.i64 }))).map((u) => u.id);
    expect(ids).toEqual([...ids].sort((a, b) => a! - b!));
    expect((await repo.users.fetch(new UserCriteria().withProjection({ id: PV.i64 }), 5, 3)).map((u) => u.id)).toEqual(ids.slice(5, 8));
    expect((await repo.users.fetchPage(new UserCriteria(), 2, 10)).items).toHaveLength(4);
    await expect(repo.users.fetch(new UserCriteria(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
  });

  it('insert with the units in cascade; update writes only the projected fields that changed', async () => {
    const { repo } = await openRepo();
    const created: User = {
      name: 'Conformance User',
      login: 'conformance',
      profile: 'groomer',
      units: [{ unit: { id: 2 } }, { unit: { id: 4 } }],
      initials: 'CU',
      hue: 10,
    };
    await repo.transactions.required(() => repo.users.insert(created));
    expect(created.id).toBeGreaterThan(24);
    const read = () => repo.users.fetchById(created.id!, { ...UserRepository.newProjection(), units });
    const stored = (await read())!;
    expect(stored).toMatchObject({ login: 'conformance', profile: 'groomer', initials: 'CU', hue: 10 });
    expect(stored.units).toEqual([
      { position: 1, unit: { id: 2 } },
      { position: 2, unit: { id: 4 } },
    ]);
    // projection with the name only: the units of the new bean are not written
    const renamed = { ...stored, name: 'Renamed', units: [{ unit: { id: 1 } }] };
    expect(await repo.transactions.required(() => repo.users.update(renamed, stored, { name: PV.str }))).toBe(true);
    expect((await read())!).toMatchObject({ name: 'Renamed', units: stored.units });
    // nothing changed: nothing written
    const again = (await read())!;
    expect(await repo.transactions.required(() => repo.users.update({ ...again }, again, { name: PV.str, units }))).toBe(false);
    // the units projected and changed: rewritten
    await repo.transactions.required(() => repo.users.update({ ...again, units: [{ unit: { id: 3 } }] }, again, { units }));
    expect((await read())!.units).toEqual([{ position: 1, unit: { id: 3 } }]);
    expect(await repo.users.count(new UserCriteria().userId().eq(created.id!).unitId().eq(3))).toBe(1);
    // a rolled back insert leaves nothing behind
    const lost: User = { ...created, id: undefined, login: 'lost' };
    await expect(
      repo.transactions.required(async () => {
        await repo.users.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.users.count(new UserCriteria().login().eq('lost'))).toBe(0);
  });

  it('delete: only by key, taking the units and the changed password along', async () => {
    const { repo } = await openRepo();
    await expect(repo.users.delete(new UserCriteria())).rejects.toThrow(InvalidRequestException);
    await expect(repo.users.delete(new UserCriteria().login().eq('ana'))).rejects.toThrow(InvalidRequestException);
    const created: User = { name: 'To delete', login: 'todelete', profile: 'receptionist', units: [{ unit: { id: 1 } }], initials: 'TD', hue: 0 };
    await repo.transactions.required(() => repo.users.insert(created));
    await repo.transactions.required(() => repo.passwords.insert({ user: { id: created.id! }, hash: 'changed' }));
    expect(await repo.transactions.required(() => repo.users.delete(new UserCriteria().userId().eq(created.id!)))).toBe(1);
    expect(await repo.users.fetchById(created.id!)).toBeNull();
    // the password goes with the user, in both backends
    expect(await repo.passwords.fetchById(created.id!)).toBeNull();
    // the same key again: no unit left behind by the deleted user, nor a password
    await repo.transactions.required(() => repo.users.insert({ ...created, units: [] }));
    expect((await repo.users.fetchById(created.id!, { id: PV.i64, units }))!.units).toEqual([]);
    expect(await repo.passwords.fetchById(created.id!)).toBeNull();
  });

  it("projection check: the units of a user do not bring the user's units again", async () => {
    const { repo } = await openRepo();
    const loop: User = { id: PV.i64, units: PV.singletonList({ user: { id: PV.i64, units: PV.singletonList({ position: PV.i32 }) } }) };
    await expect(repo.users.fetch(new UserCriteria().withProjection(loop), 0, 1)).rejects.toThrow(InvalidRequestException);
  });
});

describe('PasswordRepository', () => {
  it("by the user's key: none (the demo password), insert, update of the hash, the user as a relation, delete by key", async () => {
    const { repo } = await openRepo();
    expect(await repo.passwords.fetchById(2)).toBeNull();
    await expect(repo.passwords.insert({ hash: 'x' })).rejects.toThrow(InvalidRequestException);
    await repo.transactions.required(() => repo.passwords.insert({ user: { id: 2 }, hash: 'h1' }));
    const stored = (await repo.passwords.fetchById(2))!;
    expect(stored).toEqual({ user: { id: 2 }, hash: 'h1' });
    expect(Object.keys(stored).sort()).toEqual(Object.keys(PasswordRepository.newProjection()).sort());
    expect(await repo.transactions.required(() => repo.passwords.update({ user: { id: 2 }, hash: 'h1' }, stored))).toBe(false);
    expect(await repo.transactions.required(() => repo.passwords.insertOrUpdate({ user: { id: 2 }, hash: 'h2' }, stored))).toBe(true);
    expect((await repo.passwords.fetchById(2, { hash: PV.str, user: { id: PV.i64, login: PV.str } }))!).toEqual({
      hash: 'h2',
      user: { id: 2, login: 'bruno' },
    });
    expect(await repo.passwords.count(new PasswordCriteria().userId().in([1, 2, 3]))).toBe(1);
    await expect(repo.passwords.delete(new PasswordCriteria())).rejects.toThrow(InvalidRequestException);
    expect(await repo.transactions.required(() => repo.passwords.delete(new PasswordCriteria().userId().eq(2)))).toBe(1);
    expect(await repo.passwords.fetchById(2)).toBeNull();
  });
});
