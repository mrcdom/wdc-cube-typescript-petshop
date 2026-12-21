/*
 * Pets (batch A): the "register pet" flow.
 */
import { CustomerPetQuery, PetGet } from 'petshop-shared-api';
import { CustomerDetailScope, CustomerPetsTabScope } from 'petshop-frontend-presentation/customers';
import { apiSession } from 'petshop-frontend-presentation/infra';
import { PetListScope } from 'petshop-frontend-presentation/pets';
import { PetDataTabScope, PetPhotosTabScope, PetRecordScope } from 'petshop-frontend-presentation/pet-record';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { drain, settleUntil, startWithApi, useInProcessApi, type InProcessApi } from './customers-pets.fixture';
import { screenOf, type Harness } from './harness';

let server: InProcessApi;

beforeAll(() => {
  server = useInProcessApi();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const listOf = (h: Harness) => screenOf(h) as PetListScope;
const recordOf = (h: Harness) => screenOf(h) as PetRecordScope;
describe('register pet', () => {
  it("from the customer record: new pet with the record's customer; saving notifies the record (rule 17) and moves on to the photos", async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/customers/detail?cfa=7&cfb=pets', server);
    const detail = screenOf(h) as CustomerDetailScope;
    const petsTab = detail.tabBody as CustomerPetsTabScope;
    const count = petsTab.pets.length;
    const petCount = detail.petCount;
    const cards = [...petsTab.pets];
    await petsTab.onNew();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/detail/pet?cfa=7&cfb=pets');
    const record = detail.child as PetRecordScope;
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.isNew).toBe(true);
    expect(record.tabs.map((tab) => tab.code)).toEqual(['data']);
    const data = record.tabBody as PetDataTabScope;
    expect(data.customerId).toBe(7);
    expect(data.customerPicker).toBeUndefined();
    await settleUntil(h, () => data.customerLabel !== '' && data.breeds.length > 0);
    data.onSyncName('Paçoca');
    data.onSyncSpecies(0); // dog
    data.onSyncBreed(1);
    data.onSyncSize(2); // L
    data.onSyncSex('F');
    data.onSyncBirth(new Date(2024, 2, 10, 12));
    data.onSyncNeutered(true);
    data.onSyncAllergies('frango');
    await data.onSave();
    await drain(h);
    const id = record.petId!;
    expect(id).toBeGreaterThan(0);
    expect(h.history.token).toBe(`/store/customers/detail/pet?cfa=7&cfb=pets&cpa=${id}&cpb=photos`);
    expect(record.recordTab).toBe('photos');
    expect(record.tabBody).toBeInstanceOf(PetPhotosTabScope);
    expect(record.name).toBe('Paçoca');
    // the registration's address was written over: Back from the new record goes to the customer, not to an empty form
    expect(h.history.entries).toEqual(['/store/customers/detail?cfa=7&cfb=pets', `/store/customers/detail/pet?cfa=7&cfb=pets&cpa=${id}&cpb=photos`]);
    // the customer record was notified: the new card, the count; the cards that stayed are the same objects
    expect(petsTab.pets).toHaveLength(count + 1);
    expect(detail.petCount).toBe(petCount + 1);
    for (const card of cards) expect(petsTab.pets).toContain(card);
    const stored = (await new PetGet({ id }).run(apiSession())).pet;
    expect(stored).toMatchObject({
      customerId: 7,
      name: 'Paçoca',
      speciesId: 'dog',
      size: 'L',
      sex: 'F',
      birth: '2024-03-10',
      neutered: true,
      allergies: 'frango',
    });

    // photos: upload through the file zone; the first one becomes the main one
    const photos = record.tabBody as PetPhotosTabScope;
    const png = new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' });
    await photos.uploadPhoto(png, 'pacoca.png');
    await drain(h);
    expect(photos.photos).toHaveLength(1);
    expect(photos.mainPhotoId).toBe(photos.photos[0]!.id);
    expect(record.photoUrl).toBe(photos.photos[0]!.url);

    // back to the customer record: without reloading the pets (already notified)
    const loads = server.count('GET /customers/7/pets');
    await record.onBack();
    await drain(h);
    expect(h.history.token).toBe('/store/customers/detail?cfa=7&cfb=pets');
    expect(detail.child).toBeUndefined();
    expect(server.count('GET /customers/7/pets')).toBe(loads);
    h.release();
  });

  it('from the pet list: the customer is chosen in the on-demand picker', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/list?peb=cat', server);
    await listOf(h).onNew();
    await drain(h);
    expect(h.history.token).toBe('/store/pets/detail?peb=cat');
    const data = recordOf(h).tabBody as PetDataTabScope;
    const picker = data.customerPicker!;
    expect(picker).toBeDefined();
    expect(await picker.find('a')).toEqual([]); // fewer than 2 letters: no query
    const options = await picker.find('silva');
    expect(options.length).toBeGreaterThan(0);
    await picker.onPick(options[0]!.id);
    await h.settle();
    expect(picker.selectedLabel).toBe(options[0]!.label);
    expect(data.customerId).toBe(options[0]!.id);
    // clearing the combo removes the customer from the owner's state (onClear is mandatory in the picker)
    await picker.onClear();
    await h.settle();
    expect(data.customerId).toBeUndefined();
    expect(picker.selectedLabel).toBe('');
    await picker.onPick(options[0]!.id);
    await h.settle();
    expect(data.customerId).toBe(options[0]!.id);
    data.onSyncName('Mingau');
    data.onSyncSpecies(1); // cat
    await data.onSave();
    await drain(h);
    expect(h.history.token).toMatch(/^\/store\/pets\/detail\?peb=cat&pfa=\d+&pfb=photos$/);
    expect((await new CustomerPetQuery({ id: options[0]!.id }).run(apiSession())).pets.some((pet) => pet.name === 'Mingau')).toBe(true);
    h.release();
  });

  it('saving without customer or name flags the fields and does not save', async () => {
    const h = await startWithApi('/store/pets/detail', server);
    const data = recordOf(h).tabBody as PetDataTabScope;
    const posts = server.count('POST /pets');
    await data.onSave();
    await h.settle();
    expect(data.nameError).toBe('Informe o nome do pet.');
    expect(data.customerError).toBe('Escolha o tutor.');
    expect(server.count('POST /pets')).toBe(posts);
    h.release();
  });
});
