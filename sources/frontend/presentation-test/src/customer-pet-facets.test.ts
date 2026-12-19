/*
 * The customer and pet lists' panels (search phase 3): the facets loaded beside the page over the same filters (the
 * newest winning, a failure leaving the list), asked for again only when a filter changes; the counts in the filters'
 * labels; the customers' unit filter in the address. Over the in-process API (each count is the list's total when the
 * choice is added) and test doubles (the races, the failures).
 */
import { CustomerListScope } from 'petshop-frontend-presentation/customers';
import { PetListScope } from 'petshop-frontend-presentation/pets';
import { ApiError } from 'petshop-frontend-presentation/domain';
import { CustomerFacetsGet, PetFacetsGet, type CustomerFacets } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drain, startWithApi, useInProcessApi } from './customers-pets.fixture';
import { holdAction, mockAction, screenOf, type Harness } from './harness';

afterEach(() => {
  vi.restoreAllMocks();
});

const customersOf = (h: Harness) => screenOf(h) as CustomerListScope;
const petsOf = (h: Harness) => screenOf(h) as PetListScope;
const nbsp = (text: string) => text.replace(/ /g, ' ');
/** The count in a label ("Ativos (1.204)" → 1204). */
const countIn = (label: string) => Number(/\(([\d.]+)\)$/.exec(nbsp(label))![1]!.replace(/\./g, ''));

describe('the customer list: the facets beside the page', () => {
  it('loaded with the page over the same filters; the situations and the units with their counts', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/customers/list?cla=silva&cld=active&clc=name:desc', server);
    const list = customersOf(h);
    expect(server.count('GET /customers/facets')).toBe(1);
    expect(server.calls.filter((c) => c.startsWith('GET /customers/facets'))).toHaveLength(1);
    const facets = list.facets!;
    expect(facets.total).toBe(list.total);
    expect(list.statusOptions.map((o) => nbsp(o.label))).toEqual([
      `Todas as situações (${facets.situations.reduce((sum, s) => sum + s.count, 0)})`,
      `Ativos (${facets.situations[0]!.count})`,
      `Inativos (${facets.situations[1]!.count})`,
      `Devedores (${facets.situations[2]!.count})`,
    ]);
    expect(list.units.map((u) => u.id).sort((a, b) => a - b)).toEqual(facets.units.map((u) => u.id).sort((a, b) => a - b));
    expect(list.unitOptions[0]!.code).toBeUndefined();
    expect(list.unitOptions.slice(1).map((o) => [o.code, nbsp(o.label)])).toEqual(facets.units.map((u) => [u.id, `${u.name} (${u.count})`]));
    h.release();
  });

  it('each count is the total the list gives when the choice is added', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/customers/list?cla=silva', server);
    const list = customersOf(h);
    const situation = list.statusOptions[2]!;
    const expected = countIn(situation.label);
    await list.onStatus(situation.code);
    await drain(h);
    expect(list.total).toBe(expected);
    expect(list.facets?.total).toBe(expected);
    const unit = list.unitOptions.find((o) => o.code !== undefined && countIn(o.label) > 0)!;
    const ofUnit = countIn(unit.label);
    await list.onUnit(unit.code);
    await drain(h);
    expect(h.history.token).toBe(`/store/customers/list?cla=silva&cld=inactive&clf=${unit.code}`);
    expect(list.total).toBe(ofUnit);
    expect(list.rows.every((row) => row.unitName === list.units.find((u) => u.id === unit.code)!.name)).toBe(true);
    h.release();
  });

  it('the page and the order do not ask for them again; a filter does; clearing the filters drops the unit', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/customers/list?clf=2', server);
    const list = customersOf(h);
    expect(list.unit).toBe(2);
    expect(list.filtered).toBe(true);
    await list.onQuery({ sort: list.sort, page: 2 });
    await list.onQuery({ sort: [{ field: 'balance', desc: true }], page: 1 });
    await drain(h);
    expect(server.count('GET /customers/facets')).toBe(1);
    await list.onStatus('debtor');
    await drain(h);
    expect(server.count('GET /customers/facets')).toBe(2);
    await list.onClearFilters();
    await drain(h);
    expect(list.unit).toBeUndefined();
    expect(h.history.token).toBe('/store/customers/list?clc=balance:desc');
    expect(server.count('GET /customers/facets')).toBe(3);
    h.release();
  });

  it('the answer to an old filter that arrives last stays quiet (R6)', async () => {
    const server = useInProcessApi();
    const facets = (total: number): CustomerFacets => ({ total, situations: [], units: [] });
    mockAction(CustomerFacetsGet, (action) => ({ facets: facets(action.situation === 'debtor' ? 33 : 22) }));
    const h = await startWithApi('/store/customers/list', server);
    const list = customersOf(h);
    const held = holdAction(CustomerFacetsGet);
    await list.onStatus('inactive');
    await list.onStatus('debtor');
    expect(held.calls).toHaveLength(2);
    held.calls[1]!.release();
    await drain(h);
    held.calls[0]!.release();
    await drain(h);
    expect(list.facets?.total).toBe(33);
    held.restore();
    h.release();
  });

  it('a failure drops the counts, never the grid; nothing is reported; the next filter asks again', async () => {
    const server = useInProcessApi();
    const failing = mockAction(CustomerFacetsGet, () => {
      throw new ApiError(500, { code: 'internal', message: 'down' });
    });
    const h = await startWithApi('/store/customers/list', server);
    const list = customersOf(h);
    expect(h.takeErrors()).toEqual([]);
    expect(list.facets).toBeUndefined();
    expect(list.error).toBeUndefined();
    expect(list.rows.length).toBeGreaterThan(0);
    expect(list.statusOptions.map((o) => o.label)).toEqual(['Todas as situações', 'Ativos', 'Inativos', 'Devedores']);
    await list.onStatus('active');
    await drain(h);
    expect(failing).toHaveBeenCalledTimes(2);
    h.release();
  });
});

describe('the pet list: the facets beside the page', () => {
  it('loaded with the page over the same filters; the species and the sizes with their counts', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/pets/list?pea=silva&pec=M', server);
    const list = petsOf(h);
    expect(server.count('GET /pets/facets')).toBe(1);
    const facets = list.facets!;
    expect(facets.total).toBe(list.total);
    const species = (id: string) => facets.species.find((s) => s.id === id)?.count ?? 0;
    expect(nbsp(list.speciesOptions[0]!.label)).toBe(`Todas as espécies (${facets.species.reduce((sum, s) => sum + s.count, 0)})`);
    expect(nbsp(list.speciesOptions.find((o) => o.code === 'cat')!.label)).toBe(`Gato (${species('cat')})`);
    expect(list.sizeOptions.map((o) => nbsp(o.label))).toEqual([
      `Todos (${facets.sizes.reduce((sum, s) => sum + s.count, 0)})`,
      ...facets.sizes.map((s) => `${{ S: 'Pequeno', M: 'Médio', L: 'Grande', XL: 'Gigante' }[s.size]} (${s.count})`),
    ]);
    h.release();
  });

  it('each count is the total the list gives when the choice is added; the page and the view ask for nothing', async () => {
    const server = useInProcessApi();
    const h = await startWithApi('/store/pets/list?pea=silva', server);
    const list = petsOf(h);
    await list.onPage(2);
    await list.onView('grid');
    await drain(h);
    expect(server.count('GET /pets/facets')).toBe(1);
    const dog = list.speciesOptions.find((o) => o.code === 'dog')!;
    const dogs = countIn(dog.label);
    await list.onSpecies('dog');
    await drain(h);
    expect(list.total).toBe(dogs);
    expect(server.count('GET /pets/facets')).toBe(2);
    const large = list.sizeOptions.find((o) => o.code === 'L')!;
    const expected = countIn(large.label);
    await list.onSize('L');
    await drain(h);
    expect(list.total).toBe(expected);
    expect(list.facets?.total).toBe(expected);
    h.release();
  });

  it('a failure drops the counts, never the list', async () => {
    const server = useInProcessApi();
    mockAction(PetFacetsGet, () => {
      throw new ApiError(500, { code: 'internal', message: 'down' });
    });
    const h = await startWithApi('/store/pets/list', server);
    const list = petsOf(h);
    expect(h.takeErrors()).toEqual([]);
    expect(list.facets).toBeUndefined();
    expect(list.pets.length).toBeGreaterThan(0);
    expect(list.speciesOptions[0]!.label).toBe('Todas as espécies');
    h.release();
  });
});
