/*
 * Pets (batch A): the list as cards/grid.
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

describe('pet list', () => {
  it('cold start with filters; species and size outside the list leave the address', async () => {
    let h = await startWithApi('/store/pets/list?peb=cat&pec=S&pee=grid', server);
    const list = listOf(h);
    expect(h.history.token).toBe('/store/pets/list?peb=cat&pec=S&pee=grid');
    expect(list.view).toBe('grid');
    expect(list.error).toBeUndefined();
    expect(list.pets.length).toBeGreaterThan(0);
    expect(list.pets.every((pet) => pet.speciesId === 'cat' && pet.size === 'S')).toBe(true);
    expect(list.pets[0]!.photoUrl).toMatch(/^http:\/\/petshop\.test\/api\/(img\/pet\/\d+\.svg|files\/\d+)$/);
    h.release();

    h = await startWithApi('/store/pets/list?peb=dragao&pec=XXL&pee=lista', server);
    expect(h.history.token).toBe('/store/pets/list');
    expect(listOf(h).pets).toHaveLength(25);
    h.release();
  });

  it('switching the view does not reload; species, size and page go to the address', async () => {
    const h = await startWithApi('/store/pets/list', server);
    const list = listOf(h);
    const cards = list.pets;
    const loads = server.count('GET /pets?');
    await list.onView('grid');
    await h.settle();
    expect(h.history.token).toBe('/store/pets/list?pee=grid');
    expect(server.count('GET /pets?')).toBe(loads);
    expect(list.pets).toBe(cards);
    await list.onSpecies('dog');
    await drain(h);
    await list.onSize('L');
    await drain(h);
    await list.onPage(3);
    await drain(h);
    expect(h.history.token).toBe('/store/pets/list?peb=dog&pec=L&ped=3&pee=grid');
    expect(list.pets.every((pet) => pet.speciesId === 'dog' && pet.size === 'L')).toBe(true);
    // a new filter goes back to page 1
    await list.onSize('M');
    await drain(h);
    expect(h.history.token).toBe('/store/pets/list?peb=dog&pec=M&pee=grid');
    h.release();
  });

  it('rule 6: the page requested last is the one that stays', async () => {
    const h = await startWithApi('/store/pets/list', server);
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
    expect(h.history.token).toBe('/store/pets/list?ped=5');
    h.release();
  });

  it('opening a card leads to the record (pets mount) with the header right away; going back returns the list', async () => {
    const h = await startWithApi('/store/pets/list?pea=rex', server);
    const card = listOf(h).pets[0]!;
    await card.onOpen();
    await h.settle();
    const id = card.identity as number;
    expect(h.history.token).toBe(`/store/pets/detail?pea=rex&pfa=${id}`);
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
    expect(h.history.token).toBe('/store/pets/list?pea=rex');
    h.release();
  });
});
