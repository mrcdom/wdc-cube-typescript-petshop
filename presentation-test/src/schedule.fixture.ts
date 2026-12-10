/*
 * Dados de teste da agenda (lote B) e o dublê de `ScheduleApi`: usados pelos testes da agenda e pela
 * partida a frio dos places.
 */
import { ApiError, type Service, type Unit, type User } from 'petshop-presentation/domain';
import { addDays, localDate, ScheduleApi, type CustomerHit, type FreeSlot, type PetHit, type ServiceCategory, type VisitRow } from 'petshop-presentation/schedule';
import { vi } from 'vitest';

// :: Dados de teste (datas a partir de hoje: o assistente não agenda no passado)

export const TODAY = localDate();
export const DAY = addDays(TODAY, 3);
export const OPEN: [string, string] = ['08:00', '18:00'];

export const UNITS: Unit[] = [1, 2].map((id) => ({
  id,
  name: id === 1 ? 'São Paulo' : 'Campinas',
  city: '',
  state: 'SP',
  lat: 0,
  long: 0,
  hours: [OPEN, OPEN, OPEN, OPEN, OPEN, OPEN, OPEN],
  holidays: [],
  monthlyGoal: 0,
}));

export const user = (id: number, name: string, profile: User['profile'], unitIds = [1]): User => ({
  id,
  name,
  login: name.toLowerCase(),
  profile,
  unitIds,
  initials: name.slice(0, 2),
  hue: 0,
});
export const USERS: User[] = [user(1, 'Ana', 'gerente', [1, 2]), user(10, 'Carla', 'veterinario'), user(11, 'Davi', 'banho_tosa'), user(12, 'Edu', 'banho_tosa', [2])];

export const CATEGORIES: ServiceCategory[] = [
  { id: 'banho', name: 'Banho', color: '#4f9bd9' },
  { id: 'consulta', name: 'Consulta', color: '#e0803a' },
];

export const SERVICES: Service[] = [
  { id: 1, category: 'banho', name: 'Banho tradicional', minutes: 60, prices: { P: 4500, M: 6000, G: 8000, GG: 9000 }, color: '#4f9bd9' },
  { id: 2, category: 'banho', name: 'Corte de unhas', minutes: 15, prices: { P: 2000, M: 2000, G: 2500, GG: 2500 }, color: '#4f9bd9' },
  { id: 3, category: 'consulta', name: 'Consulta clínica', minutes: 30, prices: { P: 15000, M: 15000, G: 15000, GG: 15000 }, color: '#e0803a' },
];

export function visit(id: number, start: string, end: string, professionalId: number, extra: Partial<VisitRow> = {}): VisitRow {
  const person = USERS.find((u) => u.id === professionalId)!;
  return {
    id,
    unitId: 1,
    petId: 100 + id,
    serviceIds: [1],
    professionalId,
    start,
    end,
    status: 'agendado',
    notes: '',
    events: [{ at: `${TODAY}T08:00`, status: 'agendado', userId: 1, note: '' }],
    petName: `Pet ${id}`,
    speciesId: 'cao',
    customerId: 7,
    customerName: 'Maria Souza',
    serviceNames: ['Banho tradicional'],
    category: 'banho',
    color: '#4f9bd9',
    professionalName: person.name,
    price: 6000,
    ...extra,
  };
}

export const CUSTOMER: CustomerHit = { id: 7, name: 'Maria Souza', cpf: '12345678909', phones: ['11912345678'], petCount: 2 };
export const PETS: PetHit[] = [
  { id: 21, name: 'Rex', customerId: 7, speciesName: 'Cão', breedName: 'Vira-lata', size: 'M', sex: 'M', birth: null, photoUrl: 'img/pet/21.svg' },
  { id: 22, name: 'Mia', customerId: 7, speciesName: 'Gato', breedName: 'Siamês', size: 'P', sex: 'F', birth: null, photoUrl: 'img/pet/22.svg' },
];
export const SLOTS: FreeSlot[] = [
  { professionalId: 11, professionalName: 'Davi', start: `${DAY}T09:00`, end: `${DAY}T10:00` },
  { professionalId: 11, professionalName: 'Davi', start: `${DAY}T14:00`, end: `${DAY}T15:00` },
];

/** O servidor de mentira: a agenda é uma lista mutável por teste. */
export function serve(visits: VisitRow[]) {
  const api = ScheduleApi.INSTANCE;
  return {
    list: vi.spyOn(api, 'list').mockImplementation(async (q) =>
      visits.filter((v) => v.unitId === q.unitId && v.start.slice(0, 10) >= q.from && v.start.slice(0, 10) <= q.to && (!q.statuses || q.statuses.split(',').includes(v.status))),
    ),
    get: vi.spyOn(api, 'get').mockImplementation(async (id) => {
      const found = visits.find((v) => v.id === id);
      if (!found) throw new ApiError(404, { code: 'nao_encontrado', message: 'Atendimento não encontrado.' });
      return found;
    }),
    move: vi.spyOn(api, 'move'),
    advance: vi.spyOn(api, 'advance'),
    saveNotes: vi.spyOn(api, 'saveNotes'),
    create: vi.spyOn(api, 'create'),
    free: vi.spyOn(api, 'free').mockResolvedValue(SLOTS),
    units: vi.spyOn(api, 'units').mockResolvedValue(UNITS),
    users: vi.spyOn(api, 'users').mockResolvedValue(USERS),
    categories: vi.spyOn(api, 'categories').mockResolvedValue(CATEGORIES),
    services: vi.spyOn(api, 'services').mockResolvedValue(SERVICES),
    customer: vi.spyOn(api, 'customer').mockImplementation(async (id) => {
      if (id !== CUSTOMER.id) throw new ApiError(404, { code: 'nao_encontrado', message: 'Tutor não encontrado.' });
      return CUSTOMER;
    }),
    petsOf: vi.spyOn(api, 'petsOf').mockResolvedValue(PETS),
    search: vi.spyOn(api, 'searchCustomers').mockResolvedValue({ items: [CUSTOMER], total: 1, page: 0, size: 25 }),
  };
}
