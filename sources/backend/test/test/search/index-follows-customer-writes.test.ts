/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers' and the pets' indexes follow the writes (run with a search side: PGlite + Orama, PostgreSQL +
 * Elasticsearch). After each kind of write that changes what the two lists show, the lists over the index
 * (`repo.customerList`, `repo.petList`) answer what the lists over SQL (`repo.customers`, `repo.pets`) answer: every
 * row (the customers with their situation on two reference days; the pets in each language), the rows touched, and
 * pages of the orders, filters and searches that read what changed. The writes: a customer created, renamed (its pets
 * hold the name), given other phones and deleted; a pet created, moved to another customer and deleted; a visit
 * created, cancelled and deleted (the activity); a sale paid on account and cancelled (the balance and the activity);
 * a unit, a species and a breed renamed; the demo restored.
 */
import {
  CustomerCreate,
  CustomerDelete,
  CustomerUpdate,
  DEMO_PASSWORD,
  DemoRestore,
  PaymentAuthorize,
  PetCreate,
  PetDelete,
  PetUpdate,
  ProductQuery,
  SaleCreate,
  SaleUpdate,
  SessionCreate,
  TaskGet,
  UnitUpdate,
  type Session,
} from 'petshop-shared-api';
import { sharedData } from 'petshop-backend-business';
import {
  BreedCriteria,
  CustomerCriteria,
  dates,
  fetchAll,
  PetCriteria,
  VisitCriteria,
  type Customer,
  type CustomerListRepository,
  type Locale,
  type Pet,
  type PetListRepository,
  type PetshopRepo,
  type Visit,
} from 'petshop-backend-domain';
import type { PersistenceBackend } from 'petshop-backend-persistence';
import { ProjectionValues } from 'wdc-persistence-domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backendOn, newStore, SEARCH, TODAY } from '../support/backends';
import { testApi } from '../support/helpers';

const PV = ProjectionValues.INSTANCE;

/** Own base: only the actions' requests go to the in-process API. */
const BASE = 'http://search.test/api';

/** The reference days of the situation: the tests' today and 100 days later (the visits scheduled ahead count then). */
const DAYS = [TODAY, dates.addDays(TODAY, 100)];

/** What the pet list reads of a pet. */
// prettier-ignore
const PET = (): Pet => ({
  id:       PV.i64,
  name:     PV.str,
  size:     'M',
  sex:      'M',
  birth:    PV.str,
  customer: { id: PV.i64, name: PV.str },
  species:  { id: PV.str, name: PV.str },
  breed:    { id: PV.i64, name: PV.str },
});

afterEach(() => vi.unstubAllGlobals());

/** A seeded store, the actions' session against an API over it, and a backend over it to compare the lists. */
async function setUp(): Promise<{ session: Session; backend: PersistenceBackend }> {
  const store = newStore();
  const api = testApi(store);
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? api.handle(new Request(url.replace('http://search.test', 'http://localhost'), init)) : realFetch(url, init),
  );
  const { session } = await new SessionCreate({ fields: { login: 'ana', password: DEMO_PASSWORD } }).run({ locale: 'pt-BR', baseUrl: BASE });
  const backend = backendOn(store);
  await backend.ready();
  return { session: { token: session.token, locale: 'pt-BR', baseUrl: BASE }, backend };
}

/** The repo of a language. */
function repoOf(backend: PersistenceBackend, locale: Locale): PetshopRepo {
  return backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
}

/** Follows a task until it finishes. */
async function finished(session: Session, taskId: number): Promise<void> {
  for (;;) {
    const { task } = await new TaskGet({ id: taskId }).run(session);
    if (task.done) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** A pet as the list reads it, as plain data (the relations' keys and names). */
function petLine(p: Pet) {
  // prettier-ignore
  return {
    id:           p.id,
    name:         p.name ?? '',
    size:         p.size,
    sex:          p.sex,
    birth:        p.birth ?? null,
    customerId:   p.customer?.id,
    customerName: p.customer?.name ?? '',
    speciesId:    p.species?.id,
    speciesName:  p.species?.name ?? '',
    breedId:      p.breed?.id ?? null,
    breedName:    p.breed?.id ? (p.breed?.name ?? '') : '',
  };
}

/**
 * The customer list over the index answers as the list over SQL, on each reference day: every row, the customers
 * touched, and the first page and the total of the situations, an order by the situation and the searches.
 */
async function customersInStep(backend: PersistenceBackend, what: string, touched: readonly number[] = [], words: readonly string[] = []): Promise<void> {
  const repo = repoOf(backend, 'pt-BR');
  for (const day of DAYS) {
    const rows = async (list: Pick<CustomerListRepository, 'fetch' | 'fetchAndCount'>) =>
      (
        await fetchAll<Customer, CustomerCriteria>(
          list,
          new CustomerCriteria().on(day).withOrderBy('id:asc').withProjection(sharedData.customerRowProjection()),
        )
      ).map(sharedData.customerRowOf);
    expect(await rows(repo.customerList), `${what}: every customer, ${day}`).toEqual(await rows(repo.customers));
    const pages: [string, () => CustomerCriteria][] = [
      ['touched', () => new CustomerCriteria().customerId().in(touched.length ? touched : [0])],
      ['by situation', () => new CustomerCriteria().withOrderBy('situation:asc,balance:desc')],
      ['active', () => new CustomerCriteria().situation().eq('active').withOrderBy('createdAt:desc')],
      ['inactive', () => new CustomerCriteria().situation().eq('inactive')],
      ['debtors', () => new CustomerCriteria().situation().eq('debtor').withOrderBy('balance:asc')],
      ...words.map((q): [string, () => CustomerCriteria] => [`search ${q}`, () => new CustomerCriteria().search().words(q)]),
    ];
    for (const [name, criteria] of pages) {
      const over = async (list: Pick<CustomerListRepository, 'fetch' | 'fetchAndCount'>) => {
        const { items, totalItems } = await list.fetchAndCount(criteria().on(day).withProjection(sharedData.customerRowProjection()), 0, 50);
        return { items: items.map(sharedData.customerRowOf), totalItems };
      };
      expect(await over(repo.customerList), `${what}: ${name}, ${day}`).toEqual(await over(repo.customers));
    }
  }
}

/** The pet list over the index answers as the list over SQL, in each language: every row and the searches. */
async function petsInStep(backend: PersistenceBackend, what: string, words: readonly string[] = []): Promise<void> {
  for (const locale of ['pt-BR', 'en-US', 'it-IT'] as const) {
    const repo = repoOf(backend, locale);
    const rows = async (list: Pick<PetListRepository, 'fetch'>, criteria: PetCriteria) =>
      (await fetchAll<Pet, PetCriteria>(list, criteria.withProjection(PET()))).map(petLine);
    expect(await rows(repo.petList, new PetCriteria()), `${what}: every pet, ${locale}`).toEqual(await rows(repo.pets, new PetCriteria()));
    for (const q of words) {
      const criteria = () => new PetCriteria().search().words(q);
      expect(await rows(repo.petList, criteria()), `${what}: search ${q}, ${locale}`).toEqual(await rows(repo.pets, criteria()));
    }
  }
}

describe.skipIf(SEARCH === 'none')('the customers and pets indexes follow the writes', () => {
  it('start in step: built from the database', async () => {
    const { backend } = await setUp();
    await customersInStep(backend, 'built', [1, 2, 3], ['silva', '119', 'gmail']);
    await petsInStep(backend, 'built', ['rex', 'labrador', 'gato']);
  });

  it('a customer created, renamed, given other phones and deleted; a pet created, moved and deleted', async () => {
    const { session, backend } = await setUp();
    const fields = { name: 'Zyxwv Qolmar', cpf: '529.982.247-25', phones: ['(11) 97531-8642'], email: 'zyxwv@example.com', cep: '', address: '' };
    const { customer } = await new CustomerCreate({ fields: { ...fields, referredBy: null, marketing: false, unitId: 1 } }).run(session);
    await customersInStep(backend, 'customer created', [customer.id], ['zyxwv', '975318642']);

    const { pet } = await new PetCreate({
      fields: {
        customerId: customer.id,
        name: 'Pqowie',
        speciesId: 'dog',
        breedId: null,
        size: 'M',
        sex: 'M',
        coat: '',
        birth: null,
        neutered: false,
        allergies: '',
      },
    }).run(session);
    await customersInStep(backend, 'pet created', [customer.id]);
    await petsInStep(backend, 'pet created', ['pqowie', 'qolmar']);

    await new CustomerUpdate({ id: customer.id, fields: { name: 'Mnbvc Renamed', phones: ['(21) 3333-1212', '(11) 90000-1111'] } }).run(session);
    await customersInStep(backend, 'customer renamed', [customer.id], ['mnbvc', '33331212', 'qolmar']);
    await petsInStep(backend, 'customer renamed', ['mnbvc', 'qolmar']);

    await new PetUpdate({ id: pet.id, fields: { customerId: 1 } }).run(session);
    await customersInStep(backend, 'pet moved', [customer.id, 1]);
    await petsInStep(backend, 'pet moved', ['pqowie']);

    await new PetDelete({ id: pet.id }).run(session);
    await customersInStep(backend, 'pet deleted', [1]);
    await petsInStep(backend, 'pet deleted', ['pqowie']);

    await new CustomerDelete({ id: customer.id }).run(session);
    await customersInStep(backend, 'customer deleted', [customer.id], ['mnbvc']);
  });

  it('a visit created, cancelled and deleted; a sale paid on account and cancelled', async () => {
    const { session, backend } = await setUp();
    const repo = repoOf(backend, 'pt-BR');
    // an inactive customer with a pet: a visit today makes them active
    // prettier-ignore
    const [owner] = await repo.customers.fetch(new CustomerCriteria()
      .on(TODAY)
      .situation().eq('inactive')
      .withProjection({ id: PV.i64, pets: PV.singletonList({ id: PV.i64 }) }), 0, 50);
    const petId = owner!.pets![0]!.id!;
    const visit: Visit = { unit: { id: 1 }, pet: { id: petId }, professional: { id: 1 }, start: `${TODAY}T08:00`, end: `${TODAY}T08:30`, status: 'scheduled' };
    await repo.transactions.required(() => repo.visits.insert(visit));
    expect(
      (await repo.customerList.fetch(new CustomerCriteria().on(TODAY).customerId().eq(owner!.id).withProjection({ situation: 'active' })))[0]?.situation,
    ).toBe('active');
    await customersInStep(backend, 'visit created', [owner!.id!]);
    await repo.transactions.required(() => repo.visits.update({ id: visit.id, status: 'cancelled' }, visit, { status: 'scheduled' }));
    await customersInStep(backend, 'visit cancelled', [owner!.id!]);
    await repo.transactions.required(() => repo.visits.delete(new VisitCriteria().visitId().eq(visit.id!)));
    await customersInStep(backend, 'visit deleted', [owner!.id!]);

    // a sale to another inactive customer, paid on account: active and a debtor
    // prettier-ignore
    const [buyer] = await repo.customers.fetch(new CustomerCriteria()
      .on(TODAY)
      .situation().eq('inactive')
      .customerId().ne(owner!.id)
      .withProjection({ id: PV.i64 }), 0, 1);
    const { page } = await new ProductQuery({ unit: 1, active: true, size: 25, sort: [{ field: 'stock', desc: true }] }).run(session);
    const { sale } = await new SaleCreate({ fields: { unitId: 1, customerId: buyer!.id! } }).run(session);
    const items = [{ kind: 'product' as const, refId: page.items[0]!.id, quantity: 1, discount: 0 }];
    const { sale: cart } = await new SaleUpdate({ id: sale.id, fields: { items } }).run(session);
    const payments = [{ method: 'on_account' as const, amount: cart.total, installments: 1 }];
    const { taskId } = await new PaymentAuthorize({ id: sale.id, fields: { payments } }).run(session);
    await finished(session, taskId);
    await customersInStep(backend, 'sale paid on account', [buyer!.id!]);
    await new SaleUpdate({ id: sale.id, fields: { status: 'cancelled' } }).run(session);
    await customersInStep(backend, 'sale cancelled', [buyer!.id!]);
  });

  it('a unit, a species and a breed renamed', async () => {
    const { session, backend } = await setUp();
    await new UnitUpdate({ id: 1, fields: { name: 'Zzz Última Unidade' } }).run(session);
    await customersInStep(backend, 'unit renamed', [1, 2, 3]);
    const pt = repoOf(backend, 'pt-BR');
    await pt.transactions.required(() => pt.species.update({ id: 'cat', name: 'Bichano Wqzx' }, { id: 'cat', name: 'Gato' }));
    await petsInStep(backend, 'species renamed', ['wqzx', 'gato']);
    const it = repoOf(backend, 'it-IT');
    const [breed] = await it.breeds.fetch(new BreedCriteria().withProjection({ id: PV.i64, name: PV.str }), 0, 1);
    await it.transactions.required(() => it.breeds.update({ id: breed!.id, name: 'Razza Kxqj' }, breed));
    await petsInStep(backend, 'breed renamed', ['kxqj']);
  });

  it('the demo restored: the indexes are built again', async () => {
    const { session, backend } = await setUp();
    const { customer } = await new CustomerCreate({
      fields: {
        name: 'Before Restore Qqzzx',
        cpf: '529.982.247-25',
        phones: ['(11) 98888-7777'],
        email: '',
        cep: '',
        address: '',
        referredBy: null,
        marketing: false,
        unitId: 1,
      },
    }).run(session);
    await customersInStep(backend, 'before the restore', [customer.id], ['qqzzx']);
    await new DemoRestore().run(session);
    await customersInStep(backend, 'restored', [customer.id], ['qqzzx']);
    await petsInStep(backend, 'restored');
    expect(await repoOf(backend, 'pt-BR').customerList.count(new CustomerCriteria().search().words('qqzzx'))).toBe(0);
  });
});
