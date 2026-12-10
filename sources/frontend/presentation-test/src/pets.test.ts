/*
 * Pets (lote A): a lista em cartões/grade.
 */
import { PetQuery } from 'petshop-shared-api';
import { PetListScope } from 'petshop-frontend-presentation/pets';
import { PetRecordScope, PetSummaryTabScope } from 'petshop-frontend-presentation/pet-record';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drain, startWithApi, useInProcessApi, type InProcessApi } from './customers-pets.fixture';
import { holdAction, screenOf, type Harness } from './harness';

let server: InProcessApi;

beforeAll(() => {
  server = useInProcessApi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const listOf = (h: Harness) => screenOf(h) as PetListScope;
const recordOf = (h: Harness) => screenOf(h) as PetRecordScope;

describe('lista de pets', () => {
  it('partida a frio com filtros; espécie e porte fora da lista saem do endereço', async () => {
    let h = await startWithApi('/loja/pets/lista?peb=gato&pec=P&pee=grade', server);
    const list = listOf(h);
    expect(h.history.token).toBe('/loja/pets/lista?peb=gato&pec=P&pee=grade');
    expect(list.view).toBe('grade');
    expect(list.error).toBeUndefined();
    expect(list.pets.length).toBeGreaterThan(0);
    expect(list.pets.every((pet) => pet.speciesId === 'gato' && pet.size === 'P')).toBe(true);
    expect(list.pets[0]!.photoUrl).toMatch(/^http:\/\/petshop\.test\/api\/(img\/pet\/\d+\.svg|arquivos\/\d+)$/);
    h.release();

    h = await startWithApi('/loja/pets/lista?peb=dragao&pec=XL&pee=lista', server);
    expect(h.history.token).toBe('/loja/pets/lista');
    expect(listOf(h).pets).toHaveLength(25);
    h.release();
  });

  it('trocar a visão não recarrega; espécie, porte e página vão ao endereço', async () => {
    const h = await startWithApi('/loja/pets/lista', server);
    const list = listOf(h);
    const cards = list.pets;
    const loads = server.count('GET /pets?');
    await list.onView('grade');
    await h.settle();
    expect(h.history.token).toBe('/loja/pets/lista?pee=grade');
    expect(server.count('GET /pets?')).toBe(loads);
    expect(list.pets).toBe(cards);
    await list.onSpecies('cao');
    await drain(h);
    await list.onSize('G');
    await drain(h);
    await list.onPage(3);
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/lista?peb=cao&pec=G&ped=3&pee=grade');
    expect(list.pets.every((pet) => pet.speciesId === 'cao' && pet.size === 'G')).toBe(true);
    // filtro novo volta à página 1
    await list.onSize('M');
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/lista?peb=cao&pec=M&pee=grade');
    h.release();
  });

  it('regra 6: a página pedida por último é a que fica', async () => {
    const h = await startWithApi('/loja/pets/lista', server);
    const list = listOf(h);
    const hold = holdAction(PetQuery);
    const a = list.onPage(2);
    await h.settle();
    hold.calls[0]!.release();
    await a;
    const b = list.onPage(5);
    await h.settle();
    hold.calls[1]!.release();
    await b;
    hold.restore();
    await drain(h);
    expect(list.page).toBe(5);
    expect(h.history.token).toBe('/loja/pets/lista?ped=5');
    h.release();
  });

  it('abrir um cartão leva à ficha (montagem de pets) com o cabeçalho na hora; voltar devolve a lista', async () => {
    const h = await startWithApi('/loja/pets/lista?pea=rex', server);
    const card = listOf(h).pets[0]!;
    await card.onOpen();
    await h.settle();
    const id = card.identity as number;
    expect(h.history.token).toBe(`/loja/pets/ficha?pea=rex&pfa=${id}`);
    const record = recordOf(h);
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.name).toBe(card.name);
    expect(record.origin).toBe('Pets');
    expect(record.canOpenCustomer).toBe(true);
    await drain(h);
    expect(record.tabBody).toBeInstanceOf(PetSummaryTabScope);
    expect((record.tabBody as PetSummaryTabScope).items.find((item) => item.label === 'Tutor')!.value).toBe(card.customerName);
    await record.onBack();
    await drain(h);
    expect(h.history.token).toBe('/loja/pets/lista?pea=rex');
    h.release();
  });
});
