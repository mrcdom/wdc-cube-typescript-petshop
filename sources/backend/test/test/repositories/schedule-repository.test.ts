/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `ServiceRepository` and `VisitRepository` (on each SQL database): the visit's row in one projection (pet
 * with its customer, services, professional, timeline with the users), the services' conditions reused in a visit's
 * collection, the relations back from the child rows, ordering, paging and the RowCap, the translatable name and
 * notes, insert/update with the services and the events in cascade (the timeline by position), rollback, delete
 * guards.
 */
import { describe, expect, it } from 'vitest';
import {
  fetchAll,
  Service,
  ServiceCriteria,
  ServiceRepository,
  Visit,
  VisitCriteria,
  VisitOrderBy,
  VisitRepository,
  type PetshopRepo,
  type VisitEvent,
} from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

/** The visit with its lists (the keys of the relations). */
const withLists = (): Visit => ({
  ...VisitRepository.newProjection(),
  services: PV.singletonList({ position: PV.i32, service: { id: PV.i64 } }),
  events: PV.singletonList({ position: PV.i32, at: PV.str, status: 'scheduled', user: { id: PV.i64 }, note: PV.str }),
});

/** A visit with more than one service and more than one event (seed data). */
async function richVisit(repo: PetshopRepo): Promise<Visit> {
  const page = await repo.visits.fetch(new VisitCriteria().unitId().eq(1).withProjection(withLists()), 0, RowCap.MAX_ROWS);
  const found = page.find((v) => v.services!.length > 1 && v.events!.length > 1);
  if (!found) throw new Error('no visit with two services and two events in the seed');
  return found;
}

/** A new visit of the first pet, for the writes. */
const newVisit = (events: VisitEvent[]): Visit => ({
  unit: { id: 1 },
  pet: { id: 1 },
  services: [{ service: { id: 1 } }, { service: { id: 2 } }],
  professional: { id: 1 },
  start: `${TODAY}T09:00`,
  end: `${TODAY}T10:00`,
  status: 'scheduled',
  notes: 'Primeira visita',
  events,
});

describe('ServiceRepository', () => {
  it('newProjection: every field, the prices as a JSON value; the criteria by category', async () => {
    const { repo } = await openRepo();
    const service = (await repo.services.fetchById(1))!;
    expect(Object.keys(service).sort()).toEqual(Object.keys(ServiceRepository.newProjection()).sort());
    expect(Object.keys(service.prices!).sort()).toEqual(['L', 'M', 'S', 'XL']);
    const baths = await fetchAll(repo.services, new ServiceCriteria().category().eq('bath').withProjection({ id: PV.i64, category: PV.str }));
    expect(baths.length).toBeGreaterThan(0);
    expect(baths.every((s) => s.category === 'bath')).toBe(true);
    await expect(repo.services.fetch(new ServiceCriteria().withOrderBy('NAME'), 0, 1)).rejects.toThrow(InvalidRequestException);
  });

  it("the name in the request's language; update writes its column, insert also the default; the prices replaced", async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    const enName = (await en.services.fetchById(1, { id: PV.i64, name: PV.str }))!.name;
    const stored = (await pt.services.fetchById(1))!;
    expect(stored.name).not.toBe(enName);
    const prices = { S: 1, M: 2, L: 3, XL: 4 };
    await pt.transactions.required(() => pt.services.update({ ...stored, name: 'Banho de teste', prices }, stored, ServiceRepository.newProjection()));
    expect(await pt.services.fetchById(1)).toMatchObject({ name: 'Banho de teste', prices });
    expect((await en.services.fetchById(1))!.name).toBe(enName);
    const created: Service = { category: 'grooming', name: 'Tosa de teste', minutes: 45, prices, color: '#123456' };
    await pt.transactions.required(() => pt.services.insert(created));
    expect((await en.services.fetchById(created.id!))!.name).toBe('Tosa de teste');
    // nothing projected changed: no write
    const again = (await pt.services.fetchById(created.id!))!;
    expect(await pt.transactions.required(() => pt.services.update({ ...again }, again, ServiceRepository.newProjection()))).toBe(false);
  });

  it('delete: refused without a criterion and for a service some visit uses; an unused one goes', async () => {
    const { repo } = await openRepo();
    await expect(repo.services.delete(new ServiceCriteria())).rejects.toThrow(InvalidRequestException);
    await expect(repo.transactions.required(() => repo.services.delete(new ServiceCriteria().serviceId().eq(1)))).rejects.toThrow(InvalidRequestException);
    const unused: Service = { category: 'bath', name: 'Sem uso', minutes: 10, prices: { S: 1, M: 1, L: 1, XL: 1 }, color: '#000000' };
    await repo.transactions.required(() => repo.services.insert(unused));
    expect(await repo.transactions.required(() => repo.services.delete(new ServiceCriteria().serviceId().eq(unused.id!)))).toBe(1);
    expect(await repo.services.fetchById(unused.id!)).toBeNull();
  });
});

describe('VisitRepository', () => {
  it('newProjection: the scalar fields and the keys of the relations, no lists', async () => {
    const { repo } = await openRepo();
    const visit = (await repo.visits.fetchById(1))!;
    expect(Object.keys(visit).sort()).toEqual(['end', 'id', 'notes', 'pet', 'professional', 'start', 'status', 'unit']);
    expect(Object.keys(visit.pet!)).toEqual(['id']);
  });

  it("the schedule's row in one query: the pet with its customer, the services, the professional, the events' users", async () => {
    const { repo } = await openRepo();
    const { id } = await richVisit(repo);
    const visit = (await repo.visits.fetchById(id!, {
      id: PV.i64,
      unit: { id: PV.i64, name: PV.str },
      pet: { id: PV.i64, name: PV.str, customer: { id: PV.i64, name: PV.str } },
      services: PV.singletonList({ position: PV.i32, service: { id: PV.i64, name: PV.str, prices: { S: 1, M: 1, L: 1, XL: 1 } } }),
      professional: { id: PV.i64, name: PV.str },
      events: PV.singletonList({ position: PV.i32, status: 'scheduled', user: { id: PV.i64, name: PV.str } }),
    }))!;
    const pet = (await repo.pets.fetchById(visit.pet!.id!, { id: PV.i64, name: PV.str, customer: { id: PV.i64, name: PV.str } }))!;
    expect(visit.pet).toEqual(pet);
    expect(visit.unit!.name).toBe((await repo.units.fetchById(visit.unit!.id!))!.name);
    expect(visit.services!.map((s) => s.position)).toEqual(visit.services!.map((_, i) => i + 1));
    for (const s of visit.services!) expect(s.service!.name).toBe((await repo.services.fetchById(s.service!.id!))!.name);
    expect(visit.professional!.name).toBe((await repo.users.fetchById(visit.professional!.id!))!.name);
    expect(visit.events!.every((e) => !!e.user?.name)).toBe(true);
  });

  it("the services' conditions filter a visit's services (the line's relation carries a ServiceCriteria); relations back from the child rows", async () => {
    const { repo } = await openRepo();
    const rich = await richVisit(repo);
    const lines = (await repo.visits.fetchById(rich.id!, {
      id: PV.i64,
      services: PV.singletonList({ position: PV.i32, service: { id: PV.i64, category: PV.str } }),
    }))!.services!;
    const category = lines[0]!.service!.category!;
    const only = async (criteria: ServiceCriteria) =>
      (await repo.visits.fetchById(rich.id!, {
        id: PV.i64,
        services: PV.singletonList({ position: PV.i32, service: PV.filtered({ id: PV.i64 }, criteria) }),
      }))!.services!.map((s) => s.position);
    // the lines whose service matches: by category and by key
    expect(await only(new ServiceCriteria().category().eq(category))).toEqual(lines.filter((s) => s.service!.category === category).map((s) => s.position));
    expect(await only(new ServiceCriteria().serviceId().eq(lines[1]!.service!.id!))).toEqual(
      lines.filter((s) => s.service!.id === lines[1]!.service!.id).map((s) => s.position),
    );
    // from an event and a service line, the visit they belong to
    const back = (await repo.visits.fetchById(rich.id!, {
      id: PV.i64,
      services: PV.singletonList({ visit: { id: PV.i64, start: PV.str } }),
      events: PV.singletonList({ visit: { id: PV.i64, status: 'scheduled' } }),
    }))!;
    expect(back.services!.every((s) => s.visit!.id === rich.id && s.visit!.start === rich.start)).toBe(true);
    expect(back.events!.every((e) => e.visit!.id === rich.id && e.visit!.status === rich.status)).toBe(true);
  });

  it('ordering BY_START (start, professional, key), paging and the RowCap', async () => {
    const { repo } = await openRepo();
    const criteria = () =>
      new VisitCriteria()
        .unitId()
        .eq(1)
        .start()
        .ge('2026-11-01')
        .start()
        .lt('2026-12-01')
        .withOrderBy(VisitOrderBy.BY_START)
        .withProjection({ id: PV.i64, start: PV.str, professional: { id: PV.i64 } });
    const all = await fetchAll(repo.visits, criteria());
    expect(all.length).toBe(await repo.visits.count(criteria()));
    const key = (v: Visit) => [v.start!, v.professional!.id!, v.id!] as const;
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [key(all[i - 1]!), key(all[i]!)];
      expect(a[0] < b[0] || (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2])))).toBe(true);
    }
    const page = await repo.visits.fetch(criteria(), 10, 5);
    expect(page.map((v) => v.id)).toEqual(all.slice(10, 15).map((v) => v.id));
    await expect(repo.visits.fetch(new VisitCriteria())).rejects.toThrow(InvalidRequestException);
    await expect(repo.visits.fetch(new VisitCriteria(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
    await expect(repo.visits.fetch(new VisitCriteria().withOrderBy('PET'), 0, 1)).rejects.toThrow(InvalidRequestException);
  });

  it('criteria: the status, the start range, the pet and anyOf', async () => {
    const { repo } = await openRepo();
    const today = await fetchAll(
      repo.visits,
      new VisitCriteria()
        .start()
        .ge(TODAY)
        .start()
        .lt(`${TODAY}T23:59`)
        .status()
        .in(['scheduled', 'confirmed'])
        .withProjection({ id: PV.i64, start: PV.str, status: 'scheduled', pet: { id: PV.i64 } }),
    );
    expect(today.length).toBeGreaterThan(0);
    expect(today.every((v) => v.start!.startsWith(TODAY) && (v.status === 'scheduled' || v.status === 'confirmed'))).toBe(true);
    const [a, b] = today;
    const either = await fetchAll(
      repo.visits,
      new VisitCriteria()
        .withAnyOf(new VisitCriteria().petId().eq(a!.pet!.id!), new VisitCriteria().petId().eq(b!.pet!.id!))
        .withProjection({ id: PV.i64, pet: { id: PV.i64 } }),
    );
    expect(either.every((v) => v.pet!.id === a!.pet!.id || v.pet!.id === b!.pet!.id)).toBe(true);
    expect(either.length).toBe(await repo.visits.count(new VisitCriteria().petId().in([a!.pet!.id!, b!.pet!.id!])));
  });

  it('insert with the services and the events in cascade; the notes in the language column and the default', async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    const visit = newVisit([{ at: `${TODAY}T08:00`, status: 'scheduled', user: { id: 2 }, note: 'Agendada' }]);
    await pt.transactions.required(() => pt.visits.insert(visit));
    const stored = (await pt.visits.fetchById(visit.id!, withLists()))!;
    expect(stored.services!.map((s) => [s.position, s.service!.id])).toEqual([
      [1, 1],
      [2, 2],
    ]);
    expect(stored.events).toEqual([{ position: 1, at: `${TODAY}T08:00`, status: 'scheduled', user: { id: 2 }, note: 'Agendada' }]);
    expect(stored).toMatchObject({ unit: { id: 1 }, pet: { id: 1 }, professional: { id: 1 }, notes: 'Primeira visita', status: 'scheduled' });
    expect((await en.visits.fetchById(visit.id!, withLists()))!).toMatchObject({ notes: 'Primeira visita', events: [{ note: 'Agendada' }] });
  });

  it('update: the services rewritten when projected and changed; the timeline by position, keeping the other languages', async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    const visit = newVisit([
      { at: `${TODAY}T08:00`, status: 'scheduled', user: { id: 2 }, note: 'Agendada' },
      { at: `${TODAY}T08:30`, status: 'confirmed', user: { id: 2 }, note: 'Confirmada' },
    ]);
    await en.transactions.required(() => en.visits.insert(visit));
    const read = (repo: PetshopRepo) => repo.visits.fetchById(visit.id!, withLists());
    let stored = (await read(pt))!;
    // in pt-BR: the second event's note changed, a third one appended, one service dropped
    await pt.transactions.required(() =>
      pt.visits.update(
        {
          ...stored,
          status: 'in_progress',
          services: [{ service: { id: 2 } }],
          events: [
            stored.events![0]!,
            { ...stored.events![1]!, note: 'Confirmada por telefone' },
            { at: `${TODAY}T09:00`, status: 'in_progress', user: { id: 1 }, note: 'Início' },
          ],
        },
        stored,
        withLists(),
      ),
    );
    stored = (await read(pt))!;
    expect(stored.status).toBe('in_progress');
    expect(stored.services!.map((s) => [s.position, s.service!.id])).toEqual([[1, 2]]);
    expect(stored.events!.map((e) => [e.position, e.status, e.note])).toEqual([
      [1, 'scheduled', 'Agendada'],
      [2, 'confirmed', 'Confirmada por telefone'],
      [3, 'in_progress', 'Início'],
    ]);
    // English keeps its note for the changed event (only the pt column was written)
    expect((await read(en))!.events!.map((e) => e.note)).toEqual(['Agendada', 'Confirmada', 'Início']);
    // a shorter timeline deletes the extra positions; lists not projected stay
    await pt.transactions.required(() =>
      pt.visits.update({ ...stored, events: stored.events!.slice(0, 1), services: [] }, stored, { events: withLists().events }),
    );
    const after = (await read(pt))!;
    expect(after.events!.map((e) => e.position)).toEqual([1]);
    expect(after.services!.map((s) => s.service!.id)).toEqual([2]);
    // a note in the three languages (text generated by the API) goes to the three columns
    const moved: VisitEvent = { at: `${TODAY}T10:00`, status: 'in_progress', user: { id: 1 }, noteTexts: { en: 'Moved', pt: 'Remarcada', it: 'Spostata' } };
    await pt.transactions.required(() => pt.visits.update({ ...after, events: [...after.events!, moved] }, after, withLists()));
    const last = async (locale: 'en-US' | 'pt-BR' | 'it-IT') => (await read(as(locale)))!.events!.at(-1)!.note;
    expect([await last('en-US'), await last('pt-BR'), await last('it-IT')]).toEqual(['Moved', 'Remarcada', 'Spostata']);
  });

  it('an error in the transaction undoes the insert and its child rows', async () => {
    const { repo } = await openRepo();
    const visit = newVisit([{ at: `${TODAY}T08:00`, status: 'scheduled', user: { id: 2 }, note: '' }]);
    await expect(
      repo.transactions.required(async () => {
        await repo.visits.insert(visit);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.visits.fetchById(visit.id!)).toBeNull();
    expect(await repo.visits.count(new VisitCriteria().visitId().eq(visit.id!))).toBe(0);
  });

  it('delete: refused without a criterion; with one, takes the services and the events along', async () => {
    const { repo } = await openRepo();
    await expect(repo.visits.delete(new VisitCriteria())).rejects.toThrow(InvalidRequestException);
    const visit = newVisit([{ at: `${TODAY}T08:00`, status: 'scheduled', user: { id: 2 }, note: '' }]);
    await repo.transactions.required(() => repo.visits.insert(visit));
    expect(await repo.transactions.required(() => repo.visits.delete(new VisitCriteria().visitId().eq(visit.id!)))).toBe(1);
    expect(await repo.visits.fetchById(visit.id!)).toBeNull();
    // the key again: no child row of the deleted visit is left to collide with
    const again = { ...newVisit([{ at: `${TODAY}T08:00`, status: 'scheduled', user: { id: 2 }, note: '' }]), id: visit.id! };
    await repo.transactions.required(() => repo.visits.insert(again));
    expect((await repo.visits.fetchById(visit.id!, withLists()))!.events).toHaveLength(1);
  });
});
