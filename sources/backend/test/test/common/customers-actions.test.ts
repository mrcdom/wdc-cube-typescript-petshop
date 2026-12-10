/*
 * Os assuntos `customers` e `pets` pelas ações, de ponta a ponta: o cliente das ações (`petshop-shared-api`, transporte
 * padrão sobre `fetch`) contra o servidor da rodada (worker em memória, SQL, Nest). Confere os Outcomes, os estados
 * (201, 204) e os erros estruturados (`is` e `reason`).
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

/** Base própria: só os pedidos das ações vão à API em processo (o Nest em teste usa o `fetch` de verdade). */
const BASE = 'http://tutores.teste/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://tutores.teste', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate().login(login).password(DEMO_PASSWORD).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`esperava RestError, veio ${String(caught)}`);
  return caught;
}

describe('customers por ações', () => {
  it('lista, inclui (201), altera, lê, pets, histórico e exclui (204); erros com reason', async () => {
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
      name: 'Tutora das Ações',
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
    expect(created.customer).toMatchObject({ name: 'Tutora das Ações', cpf: '52998224725', petCount: 0 });
    const taken = await failureOf(new CustomerCreate().fields(fields).run(ana));
    expect(taken.is(CustomerCreate.Errors.CpfTaken)).toBe(true);
    expect(taken.reason).toBe('customers.cpf_taken');
    expect((await failureOf(new CustomerCreate().fields({ ...fields, cpf: '111.111.111-11' }).run(ana))).is(CustomerCreate.Errors.Invalid)).toBe(true);
    const id = created.customer.id;
    expect((await new CustomerUpdate().id(id).fields({ email: 'tutora@exemplo.com' }).run(ana)).customer.email).toBe('tutora@exemplo.com');
    expect((await new CustomerGet().id(id).run(ana)).customer.email).toBe('tutora@exemplo.com');
    expect((await new CustomerPetQuery().id(id).run(ana)).pets).toEqual([]);
    expect((await new CustomerHistoryGet().id(id).run(ana)).history).toEqual({ visits: [], sales: [] });
    expect((await new CustomerDelete().id(id).run(ana)).status).toBe(204);
    const missing = await failureOf(new CustomerGet().id(id).run(ana));
    expect(missing.is(CustomerGet.Errors.NotFound)).toBe(true);
    expect(missing.is(RestErrors.NotFound)).toBe(true);
    expect(missing.reason).toBe('customers.customer_not_found');
    // o tutor 1 tem histórico: não se exclui
    const inUse = await failureOf(new CustomerDelete().id(1).run(ana));
    expect(inUse.is(CustomerDelete.Errors.InUse)).toBe(true);
    expect(inUse.reason).toBe('customers.customer_in_use');
    // perfil sem acesso
    const davi = await signIn('davi');
    expect((await failureOf(new CustomerDelete().id(1).run(davi))).is(RestErrors.Forbidden)).toBe(true);
  });

  it('CEP: endereço conhecido; desconhecido, 404 com reason (mensagem no idioma da sessão)', async () => {
    const ana = await signIn('ana', 'en-US');
    const { address } = await new CepGet().cep('01310100').run(ana);
    expect(address).toMatchObject({ cep: '01310100' });
    const unknown = await failureOf(new CepGet().cep('00000000').run(ana));
    expect(unknown.is(CepGet.Errors.NotFound)).toBe(true);
    expect(unknown.reason).toBe('customers.cep_not_found');
    expect(unknown.message).not.toMatch(/não/);
  });
});

describe('pets por ações', () => {
  it('lista, inclui (201), altera, vacinas, prontuário, fotos, genealogia e exclui (204)', async () => {
    const ana = await signIn('ana');
    const { page } = await new PetQuery()
      .species('gato')
      .page(0)
      .size(50)
      .sort([{ field: 'name', desc: false }])
      .run(ana);
    expect(page.items.every((p) => p.speciesId === 'gato')).toBe(true);
    const { species } = await new SpeciesQuery().run(ana);
    expect(species.some((s) => s.id === 'gato' && s.petCount > 0)).toBe(true);
    const { breeds } = await new BreedQuery().species('gato').run(ana);
    expect(breeds.every((b) => b.speciesId === 'gato')).toBe(true);
    const owner = page.items[0]!.customerId;
    const created = await new PetCreate()
      .fields({
        customerId: owner,
        name: 'Bolinha',
        speciesId: 'gato',
        breedId: null,
        size: 'P',
        sex: 'F',
        coat: '',
        birth: null,
        neutered: false,
        allergies: '',
      })
      .run(ana);
    expect(created.status).toBe(201);
    const id = created.pet.id;
    expect((await new PetUpdate().id(id).fields({ allergies: 'pólen' }).run(ana)).pet.allergies).toBe('pólen');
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

  it('pet com atendimentos não se exclui: 409 com reason', async () => {
    const ana = await signIn('ana');
    // um pet do tutor 1 com atendimento (o tutor 1 tem histórico)
    const { history } = await new CustomerHistoryGet().id(1).run(ana);
    const visit = history.visits[0] as { petId: number } | undefined;
    expect(visit).toBeDefined();
    const inUse = await failureOf(new PetDelete().id(visit!.petId).run(ana));
    expect(inUse.is(PetDelete.Errors.InUse)).toBe(true);
    expect(inUse.reason).toBe('pets.pet_in_use');
  });
});
