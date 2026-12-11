/*
 * The `customers` and `pets` subjects via actions, end to end: the actions client (`petshop-shared-api`, default
 * transport over `fetch`) against the run's server (in-memory worker, SQL, Nest). Checks the Outcomes, the statuses
 * (201, 204) and the structured errors (`is` and `reason`).
 */
import {
  BreedQuery,
  CepGet,
  CustomerCreate,
  CustomerDelete,
  CustomerGet,
  CustomerHistoryGet,
  CustomerPetQuery,
  CustomerQuery,
  CustomerUpdate,
  DEMO_PASSWORD,
  MedicalNoteCreate,
  MedicalNoteQuery,
  PedigreeGet,
  PetCreate,
  PetDelete,
  PetGet,
  PetPhotoCreate,
  PetQuery,
  PetUpdate,
  RestError,
  RestErrors,
  SessionCreate,
  SpeciesQuery,
  VaccineQuery,
  VaccineReplace,
  type Session,
} from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Own base: only the actions' requests go to the in-process API (Nest under test uses the real `fetch`). */
const BASE = 'http://customers.test/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://customers.test', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate({ fields: { login, password: DEMO_PASSWORD } }).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`expected RestError, got ${String(caught)}`);
  return caught;
}

describe('customers via actions', () => {
  it('lists, creates (201), updates, reads, pets, history and deletes (204); errors with reason', async () => {
    const ana = await signIn('ana');
    const { page } = await new CustomerQuery()
      .search('silva')
      .size(25)
      .sort([{ field: 'name', desc: true }])
      .run(ana);
    expect(page).toMatchObject({ page: 0, size: 25 });
    expect(page.items.length).toBeGreaterThan(0);
    expect([...page.items].map((r) => r.name)).toEqual([...page.items].map((r) => r.name).sort((a, b) => b.localeCompare(a, 'pt-BR')));
    const fields = {
      name: 'Actions Customer',
      cpf: '529.982.247-25',
      phones: ['(11) 98888-7777'],
      email: '',
      cep: '',
      address: '',
      referredBy: null,
      marketing: false,
      unitId: 1,
    };
    const created = await new CustomerCreate().fields(fields).run(ana);
    expect(created.status).toBe(201);
    expect(created.customer).toMatchObject({ name: 'Actions Customer', cpf: '52998224725', petCount: 0 });
    const taken = await failureOf(new CustomerCreate().fields(fields).run(ana));
    expect(taken.is(CustomerCreate.Errors.CpfTaken)).toBe(true);
    expect(taken.reason).toBe('customers.cpf_taken');
    expect((await failureOf(new CustomerCreate().fields({ ...fields, cpf: '111.111.111-11' }).run(ana))).is(CustomerCreate.Errors.Invalid)).toBe(true);
    const id = created.customer.id;
    expect((await new CustomerUpdate().id(id).fields({ email: 'customer@example.com' }).run(ana)).customer.email).toBe('customer@example.com');
    expect((await new CustomerGet().id(id).run(ana)).customer.email).toBe('customer@example.com');
    expect((await new CustomerPetQuery().id(id).run(ana)).pets).toEqual([]);
    expect((await new CustomerHistoryGet().id(id).run(ana)).history).toEqual({ visits: [], sales: [] });
    expect((await new CustomerDelete().id(id).run(ana)).status).toBe(204);
    const missing = await failureOf(new CustomerGet().id(id).run(ana));
    expect(missing.is(CustomerGet.Errors.NotFound)).toBe(true);
    expect(missing.is(RestErrors.NotFound)).toBe(true);
    expect(missing.reason).toBe('customers.customer_not_found');
    // customer 1 has history: it cannot be deleted
    const inUse = await failureOf(new CustomerDelete().id(1).run(ana));
    expect(inUse.is(CustomerDelete.Errors.InUse)).toBe(true);
    expect(inUse.reason).toBe('customers.customer_in_use');
    // profile without access
    const davi = await signIn('davi');
    expect((await failureOf(new CustomerDelete().id(1).run(davi))).is(RestErrors.Forbidden)).toBe(true);
  });

  it('CEP: known address; unknown, 404 with reason (message in the session language)', async () => {
    const ana = await signIn('ana', 'en-US');
    const { address } = await new CepGet().cep('01310100').run(ana);
    expect(address).toMatchObject({ cep: '01310100' });
    const unknown = await failureOf(new CepGet().cep('00000000').run(ana));
    expect(unknown.is(CepGet.Errors.NotFound)).toBe(true);
    expect(unknown.reason).toBe('customers.cep_not_found');
    expect(unknown.message).not.toMatch(/não/);
  });
});

describe('pets via actions', () => {
  it('lists, creates (201), updates, vaccines, medical notes, photos, pedigree and deletes (204)', async () => {
    const ana = await signIn('ana');
    const { page } = await new PetQuery()
      .species('cat')
      .page(0)
      .size(50)
      .sort([{ field: 'name', desc: false }])
      .run(ana);
    expect(page.items.every((p) => p.speciesId === 'cat')).toBe(true);
    const { species } = await new SpeciesQuery().run(ana);
    expect(species.some((s) => s.id === 'cat' && s.petCount > 0)).toBe(true);
    const { breeds } = await new BreedQuery().species('cat').run(ana);
    expect(breeds.every((b) => b.speciesId === 'cat')).toBe(true);
    const owner = page.items[0]!.customerId;
    const created = await new PetCreate()
      .fields({
        customerId: owner,
        name: 'Bolinha',
        speciesId: 'cat',
        breedId: null,
        size: 'S',
        sex: 'F',
        coat: '',
        birth: null,
        neutered: false,
        allergies: '',
      })
      .run(ana);
    expect(created.status).toBe(201);
    const id = created.pet.id;
    expect((await new PetUpdate().id(id).fields({ allergies: 'pollen' }).run(ana)).pet.allergies).toBe('pollen');
    expect((await new PetGet().id(id).run(ana)).pet.name).toBe('Bolinha');
    const { vaccines } = await new VaccineReplace()
      .id(id)
      .vaccines([{ name: 'V4', date: '2026-01-10', batch: 'L1', next: '2027-01-10' }])
      .run(ana);
    expect(vaccines).toMatchObject([{ name: 'V4', petId: id }]);
    expect((await new VaccineQuery().id(id).run(ana)).vaccines).toEqual(vaccines);
    const badDose = await failureOf(
      new VaccineReplace()
        .id(id)
        .vaccines([{ name: 'V4', date: '2026-01-10', batch: '', next: '2025-01-01' }])
        .run(ana),
    );
    expect(badDose.is(VaccineReplace.Errors.Invalid)).toBe(true);
    const note = await new MedicalNoteCreate().id(id).html('<p>ok</p><script>x</script>').attachmentIds([]).run(ana);
    expect(note.status).toBe(201);
    expect(note.note.html).not.toContain('script');
    expect((await new MedicalNoteQuery().id(id).run(ana)).notes).toHaveLength(1);
    const kleber = await signIn('kleber');
    const vetOnly = await failureOf(new MedicalNoteCreate().id(id).html('<p>x</p>').run(kleber));
    expect(vetOnly.is(MedicalNoteCreate.Errors.VetOnly)).toBe(true);
    expect(vetOnly.reason).toBe('pets.record_vet_only');
    const photo = await new PetPhotoCreate()
      .id(id)
      .file(new Blob(['<svg/>'], { type: 'image/png' }), 'bolinha.png')
      .run(ana);
    expect(photo.status).toBe(201);
    expect(photo.pet.mainPhotoId).toBe(photo.files[0]!.id);
    const badType = await failureOf(
      new PetPhotoCreate()
        .id(id)
        .file(new Blob(['x'], { type: 'text/plain' }), 'a.txt')
        .run(ana),
    );
    expect(badType.is(PetPhotoCreate.Errors.BadType)).toBe(true);
    const { pedigree } = await new PedigreeGet().id(id).run(ana);
    expect(pedigree).toMatchObject({ id, father: null, mother: null, children: [] });
    expect((await new PetDelete().id(id).run(ana)).status).toBe(204);
    const missing = await failureOf(new PetGet().id(id).run(ana));
    expect(missing.is(PetGet.Errors.NotFound)).toBe(true);
    expect(missing.reason).toBe('pets.pet_not_found');
  });

  it('a pet with visits cannot be deleted: 409 with reason', async () => {
    const ana = await signIn('ana');
    // a pet of customer 1 with a visit (customer 1 has history)
    const { history } = await new CustomerHistoryGet().id(1).run(ana);
    const visit = history.visits[0] as { petId: number } | undefined;
    expect(visit).toBeDefined();
    const inUse = await failureOf(new PetDelete().id(visit!.petId).run(ana));
    expect(inUse.is(PetDelete.Errors.InUse)).toBe(true);
    expect(inUse.reason).toBe('pets.pet_in_use');
  });
});
