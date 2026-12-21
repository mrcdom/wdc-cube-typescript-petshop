/*
 * Pet record (batch A): the generic pet-record in both mounts (`/store/pets/detail` and
 * `/store/customers/detail/pet`).
 */
import { PetGet, PetQuery, VaccineQuery } from 'petshop-shared-api';
import { CustomerDetailScope } from 'petshop-frontend-presentation/customers';
import { apiSession } from 'petshop-frontend-presentation/infra';
import {
  PetDataTabScope,
  PetNotesTabScope,
  PetPedigreeTabScope,
  PetPhotosTabScope,
  PetRecordScope,
  PetSummaryTabScope,
  PetVaccinesTabScope,
  PetWeightTabScope,
} from 'petshop-frontend-presentation/pet-record';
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

const recordOf = (h: Harness) => screenOf(h) as PetRecordScope;
describe('pet record (generic)', () => {
  it.each([
    ['/store/pets/detail?pfa=12&pfb=vaccines', 'Pets'],
    ['/store/customers/detail/pet?cfa=CUSTOMER&cpa=12&cpb=vaccines', 'Ficha do tutor'],
  ])('the same record in both mounts: %s', async (address, origin) => {
    const getPet = async () => (await new PetGet({ id: 12 }).run(apiSession())).pet;
    const pet = await getPet().catch(async () => {
      await server.signIn();
      return getPet();
    });
    const location = address.replace('CUSTOMER', String(pet.customerId));
    const h = await startWithApi(location, server);
    expect(h.history.token).toBe(location);
    const host = screenOf(h);
    const record = (host instanceof CustomerDetailScope ? host.child : host) as PetRecordScope;
    expect(record).toBeInstanceOf(PetRecordScope);
    expect(record.origin).toBe(origin);
    expect(record.name).toBe(pet.name);
    expect(record.recordTab).toBe('vaccines');
    const vaccines = record.tabBody as PetVaccinesTabScope;
    expect(vaccines).toBeInstanceOf(PetVaccinesTabScope);
    expect(vaccines.loading).toBe(false);
    await record.onSelectTab('pedigree');
    await drain(h);
    expect(h.history.token).toBe(location.replace('=vaccines', '=pedigree'));
    expect((record.tabBody as PetPedigreeTabScope).tree?.petId).toBe(12);
    h.release();
  });

  it('a tab outside the list becomes the default; every tab opens', async () => {
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=raiox', server);
    expect(h.history.token).toBe('/store/pets/detail?pfa=12');
    const record = recordOf(h);
    const kinds = {
      data: PetDataTabScope,
      vaccines: PetVaccinesTabScope,
      medical_notes: PetNotesTabScope,
      weight: PetWeightTabScope,
      pedigree: PetPedigreeTabScope,
      photos: PetPhotosTabScope,
      summary: PetSummaryTabScope,
    } as const;
    for (const [tab, Kind] of Object.entries(kinds)) {
      await record.onSelectTab(tab as keyof typeof kinds);
      await drain(h);
      expect(record.tabBody).toBeInstanceOf(Kind);
    }
    expect(h.history.token).toBe('/store/pets/detail?pfa=12');
    h.release();
  });

  it('vaccines: adding, changing and removing is a draft until saving; saving stores the list', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=20&pfb=vaccines', server);
    const tab = recordOf(h).tabBody as PetVaccinesTabScope;
    const before = tab.rows.length;
    expect(tab.check({ name: 'V10', date: new Date(2026, 5, 1), next: new Date(2026, 4, 1) })).toBe('A próxima dose não pode ser antes da aplicação.');
    await tab.onCommitRow({ key: 'new', name: 'Antirrábica', date: new Date(2026, 10, 20, 12), batch: 'L-77', next: new Date(2027, 10, 20, 12) });
    await h.settle();
    expect(tab.dirty).toBe(true);
    expect(tab.rows).toHaveLength(before + 1);
    expect(tab.rows[0]!.date).toBe('2026-11-20');
    expect(tab.rows[0]!.status).toBe('up_to_date');
    if (before > 0) {
      const last = tab.rows.at(-1)!;
      await tab.onDeleteRow(String(last.identity));
      await h.settle();
      expect(tab.rows).toHaveLength(before);
    }
    await tab.onSave();
    await drain(h);
    expect(tab.dirty).toBe(false);
    const stored = (await new VaccineQuery({ id: 20 }).run(apiSession())).vaccines;
    expect(stored.some((v) => v.name === 'Antirrábica' && v.batch === 'L-77' && v.next === '2027-11-20')).toBe(true);
    expect(stored).toHaveLength(before === 0 ? 1 : before);
    h.release();
  });

  it('saved vaccines: the already open summary shows the new next dose (without keeping the previous one)', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=21', server);
    const record = recordOf(h);
    const summary = record.tabBody as PetSummaryTabScope;
    expect(summary).toBeInstanceOf(PetSummaryTabScope);
    await record.onSelectTab('vaccines');
    await drain(h);
    const tab = record.tabBody as PetVaccinesTabScope;
    // a recent dose with a booster coming up soon: becomes the next one
    await tab.onCommitRow({ key: 'new', name: 'Reforço Teste', date: new Date(2026, 11, 1, 12), batch: 'T-1', next: new Date(2026, 11, 10, 12) });
    await tab.onSave();
    await drain(h);
    await record.onSelectTab('summary');
    await drain(h);
    expect(record.tabBody).toBe(summary);
    expect(summary.nextVaccineLabel).toBe('Reforço Teste em 10/12/2026');
    h.release();
  });

  it('weight: the new weighing enters the curve and the summary header', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=30&pfb=weight', server);
    const record = recordOf(h);
    const tab = record.tabBody as PetWeightTabScope;
    const count = tab.points.length;
    tab.onSyncDate(new Date(2026, 11, 3, 12));
    tab.onSyncKg('abc');
    expect(tab.kgError).toBe('Peso em quilos, entre 0 e 200 (ex.: 12,5).');
    tab.onSyncKg('12,5');
    await tab.onAdd();
    await drain(h);
    expect(tab.points.some((p) => p.date === '2026-12-03' && p.grams === 12500)).toBe(true);
    expect(tab.points.filter((p) => p.date === '2026-12-03')).toHaveLength(1); // one per day
    expect(tab.points.length).toBeGreaterThanOrEqual(count);
    expect(tab.newKg).toBe('');
    await record.onSelectTab('summary');
    await drain(h);
    expect((record.tabBody as PetSummaryTabScope).weightLabel).toBe('12,5 kg em 03/12/2026');
    h.release();
  });

  it('pedigree: opening a relative switches the pet in the same place (no flip), and the address follows', async () => {
    // a pet with a known father
    const page = (await new PetQuery({ species: 'dog', page: 0, size: 100, sort: [{ field: 'name', desc: false }] }).run(apiSession())).page;
    const child = page.items.find((pet) => pet.fatherId !== null)!;
    expect(child).toBeDefined();
    const h = await startWithApi(`/store/pets/detail?pfa=${child.id}&pfb=pedigree`, server);
    const record = recordOf(h);
    const tab = record.tabBody as PetPedigreeTabScope;
    const father = tab.tree!.parents[0]!;
    expect(father.role).toBe('Pai');
    expect(father.petId).toBe(child.fatherId);
    await tab.onOpenPet(father.petId!);
    await drain(h);
    expect(recordOf(h)).toBe(record);
    expect(record.petId).toBe(child.fatherId);
    expect(record.recordTab).toBe('summary');
    expect(h.history.token).toBe(`/store/pets/detail?pfa=${child.fatherId}`);
    h.history.navigate(h.history.tokens.at(-2)!); // back
    await drain(h);
    expect(record.petId).toBe(child.id);
    h.release();
  });

  it('pedigree: the record answers while the relative loads, and the last pet asked for wins', async () => {
    const page = (await new PetQuery({ species: 'dog', page: 0, size: 100, sort: [{ field: 'name', desc: false }] }).run(apiSession())).page;
    const child = page.items.find((pet) => pet.fatherId !== null)!;
    const h = await startWithApi(`/store/pets/detail?pfa=${child.id}&pfb=pedigree`, server);
    const record = recordOf(h);
    const childName = record.name;
    const father = (record.tabBody as PetPedigreeTabScope).tree!.parents[0]!;
    const held = holdAction(PetGet);
    try {
      // the click does not wait for the father: the record is already his, loading
      await (record.tabBody as PetPedigreeTabScope).onOpenPet(father.petId!);
      await drain(h);
      expect(record.petId).toBe(child.fatherId);
      expect(record.loading).toBe(true);
      // Back while the father is on his way: the child again, asked for last
      h.history.back();
      await drain(h);
      expect(record.petId).toBe(child.id);
      const ofPet = (id: number) => held.calls.filter((call) => call.action.id === id);
      ofPet(child.id).forEach((call) => call.release());
      await drain(h);
      expect(record.loading).toBe(false);
      expect(record.name).toBe(childName);
      // the father's answer arrives last and writes nothing
      ofPet(child.fatherId!).forEach((call) => call.release());
      await drain(h);
    } finally {
      held.restore();
    }
    expect(record.petId).toBe(child.id);
    expect(record.name).toBe(childName);
    h.release();
  });

  it('summary: a failure querying the vaccines does not pass for "no vaccines recorded"', async () => {
    vi.spyOn(VaccineQuery.prototype, 'remote').mockRejectedValue(new Error('rede fora'));
    const h = await startWithApi('/store/pets/detail?pfa=12', server);
    const summary = recordOf(h).tabBody as PetSummaryTabScope;
    expect(summary.nextVaccineLabel).toBe('não foi possível consultar as vacinas');
    expect(h.scope.alert).toBeUndefined();
    h.release();
  });

  it('open pedigree: the pet renamed on the Data tab shows with the new name at the root of the tree', async () => {
    server = useInProcessApi(true);
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=pedigree', server);
    const record = recordOf(h);
    const pedigree = record.tabBody as PetPedigreeTabScope;
    expect(pedigree.tree!.name).toBe(record.name);
    await record.onSelectTab('data');
    await drain(h);
    const data = record.tabBody as PetDataTabScope;
    data.onSyncName('Nome Novo');
    await data.onSave();
    await drain(h);
    await record.onSelectTab('pedigree');
    await drain(h);
    expect(record.tabBody).toBe(pedigree);
    expect(pedigree.tree!.name).toBe('Nome Novo');
    h.release();
  });

  it('groomer profile: data and vaccines read-only; medical notes without write access', async () => {
    const h = await startWithApi('/store/pets/detail?pfa=12&pfb=data', server, 'davi');
    const record = recordOf(h);
    expect((record.tabBody as PetDataTabScope).readOnly).toBe(true);
    await record.onSelectTab('medical_notes');
    await drain(h);
    expect((record.tabBody as PetNotesTabScope).canWrite).toBe(false);
    h.release();
  });
});
