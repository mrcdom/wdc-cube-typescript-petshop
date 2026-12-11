/*
 * New booking without navigation: the wizard's calculations (typed time, how far one gets, services,
 * pets, customers, times) and what is still to fetch (`NewVisitCache`).
 */
import {
  checkServices,
  customerOptionOf,
  NewVisitCache,
  parseTime,
  petChoiceOf,
  professionalChoicesOf,
  reachOf,
  serviceChoicesOf,
  slotGroupsOf,
  slotsNoteOf,
} from 'petshop-frontend-presentation/schedule';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, CUSTOMER, DAY, PETS, SERVICES, SLOTS } from './schedule.fixture';

const catalog = { services: SERVICES, categories: CATEGORIES };
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('wizard choices', () => {
  it('typed time', () => {
    expect(parseTime('09:30')).toBe(9 * 60 + 30);
    expect(parseTime('930')).toBe(9 * 60 + 30);
    expect(parseTime('12')).toBeUndefined();
    expect(parseTime('25:00')).toBeUndefined();
  });

  it('how far one gets: each step needs the previous one; the requested step does not go past it', () => {
    const none = { services: [], servicesError: '' };
    expect(reachOf(none, 3)).toEqual({ reachable: 1, step: 1 });
    expect(reachOf({ ...none, customer: 7, pet: 21 }, 5)).toEqual({ reachable: 3, step: 3 });
    expect(reachOf({ customer: 7, pet: 21, services: [1], servicesError: 'x' }, 5).reachable).toBe(3);
    expect(reachOf({ customer: 7, pet: 21, services: [1], servicesError: '', start: `${DAY}T09:00`, professional: 11 }, 2)).toEqual({ reachable: 5, step: 2 });
  });

  it('services with the size price; a single team; what does not exist leaves', () => {
    const choices = serviceChoicesOf(catalog, 'L');
    expect(choices.map((c) => c.price)).toEqual([8000, 2500, 15000]);
    expect(plain(choices[0]!.label)).toBe('Banho tradicional · 1h · R$ 80,00');
    expect(choices[2]!.categoryName).toBe('Consulta');
    expect(checkServices(catalog, [1, 2, 99])).toEqual({ services: [1, 2], error: '' });
    expect(checkServices(catalog, [1, 3]).error).toBe('Escolha serviços de uma equipe só (banho e tosa e veterinária): agende os outros separadamente.');
  });

  it('pet and customer as the lists show them', () => {
    const mia = petChoiceOf(PETS[1]!, (path) => `/api/${path}`);
    expect([mia.title, mia.detail, mia.photoUrl]).toEqual(['Mia ♀', 'Gato · Siamês · P', '/api/img/pet/22.svg']);
    expect(customerOptionOf(CUSTOMER)).toEqual({ id: 7, label: 'Maria Souza · (11) 91234-5678' });
  });

  it('times per professional, with the filters, and the notice', () => {
    const slots = [...SLOTS, { professionalId: 10, professionalName: 'Carla', start: `${DAY}T10:00`, end: `${DAY}T10:30` }];
    expect(professionalChoicesOf(slots).map((c) => c.id)).toEqual([undefined, 11, 10]);
    const all = slotGroupsOf(slots, undefined, undefined);
    expect(all.map((g) => [g.professionalName, g.slots.map((s) => s.label), g.label])).toEqual([
      ['Davi', ['09:00', '14:00'], 'Davi · 2 horários'],
      ['Carla', ['10:00'], 'Carla · 1 horário'],
    ]);
    expect(slotGroupsOf(slots, 11, 12 * 60).map((g) => g.slots.map((s) => s.label))).toEqual([['14:00']]);
    expect(slotsNoteOf(0, 0)).toBe('Nenhum horário livre nesta data para estes serviços.');
    expect(slotsNoteOf(3, 0)).toBe('Nenhum horário com estes filtros.');
    expect(slotsNoteOf(3, 1)).toBe('');
  });
});

describe('what is still to fetch', () => {
  const wants = { customer: 7, reachable: 4, date: DAY, services: [1], unitId: 1 };

  it('asks only for what is not at hand; 409 forgets the times', () => {
    const cache = new NewVisitCache();
    const first = cache.needs(wants)!;
    expect(first.catalog).toBe(true);
    expect(first.customer).toBe(7);
    expect(first.slots?.signature).toBe(`1|${DAY}|1`);
    cache.accept({ catalog, customer: { id: 7, info: CUSTOMER, pets: PETS }, slots: { signature: first.slots!.signature, list: SLOTS } });
    expect(cache.needs(wants)).toBeUndefined();
    expect(cache.slotOf(`${DAY}T14:00`, 11)).toBe(SLOTS[1]);
    expect(cache.needs({ ...wants, reachable: 3 })).toBeUndefined();
    cache.forgetSlots();
    expect(cache.needs(wants)).toEqual({ catalog: false, customer: undefined, slots: { signature: `1|${DAY}|1`, unitId: 1, date: DAY, services: [1] } });
  });
});
