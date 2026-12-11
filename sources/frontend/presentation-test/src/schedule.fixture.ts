/*
 * Dados de teste da agenda (lote B) e os dublês das ações da agenda: usados pelos testes da agenda e pela
 * partida a frio dos places.
 */
import {
  CustomerGet,
  CustomerPetQuery,
  CustomerQuery,
  FreeSlotQuery,
  ServiceCategoryQuery,
  ServiceQuery,
  UnitQuery,
  UserQuery,
  VisitCreate,
  VisitEventCreate,
  VisitGet,
  VisitQuery,
  VisitUpdate,
  type CustomerRow,
  type NewVisit,
  type PetRow,
  type VisitStatus,
} from 'petshop-shared-api';
import { ApiError, type Service, type Unit, type User } from 'petshop-frontend-presentation/domain';
import {
  addDays,
  localDate,
  type CustomerHit,
  type FreeSlot,
  type PetHit,
  type ScheduleQuery,
  type ServiceCategory,
  type VisitRow,
} from 'petshop-frontend-presentation/schedule';
import { vi } from 'vitest';
import { mockAction } from './harness';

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
export const USERS: User[] = [
  user(1, 'Ana', 'manager', [1, 2]),
  user(10, 'Carla', 'veterinarian'),
  user(11, 'Davi', 'groomer'),
  user(12, 'Edu', 'groomer', [2]),
];

export const CATEGORIES: ServiceCategory[] = [
  { id: 'bath', name: 'Banho', color: '#4f9bd9' },
  { id: 'consultation', name: 'Consulta', color: '#e0803a' },
];

export const SERVICES: Service[] = [
  { id: 1, category: 'bath', name: 'Banho tradicional', minutes: 60, prices: { S: 4500, M: 6000, L: 8000, XL: 9000 }, color: '#4f9bd9' },
  { id: 2, category: 'bath', name: 'Corte de unhas', minutes: 15, prices: { S: 2000, M: 2000, L: 2500, XL: 2500 }, color: '#4f9bd9' },
  { id: 3, category: 'consultation', name: 'Consulta clínica', minutes: 30, prices: { S: 15000, M: 15000, L: 15000, XL: 15000 }, color: '#e0803a' },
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
    status: 'scheduled',
    notes: '',
    events: [{ at: `${TODAY}T08:00`, status: 'scheduled', userId: 1, note: '' }],
    petName: `Pet ${id}`,
    speciesId: 'dog',
    customerId: 7,
    customerName: 'Maria Souza',
    serviceNames: ['Banho tradicional'],
    category: 'bath',
    color: '#4f9bd9',
    professionalName: person.name,
    price: 6000,
    ...extra,
  };
}

export const CUSTOMER: CustomerHit = { id: 7, name: 'Maria Souza', cpf: '12345678909', phones: ['11912345678'], petCount: 2 };
export const PETS: PetHit[] = [
  { id: 21, name: 'Rex', customerId: 7, speciesName: 'Cão', breedName: 'Vira-lata', size: 'M', sex: 'M', birth: null, photoUrl: 'img/pet/21.svg' },
  { id: 22, name: 'Mia', customerId: 7, speciesName: 'Gato', breedName: 'Siamês', size: 'S', sex: 'F', birth: null, photoUrl: 'img/pet/22.svg' },
];
export const SLOTS: FreeSlot[] = [
  { professionalId: 11, professionalName: 'Davi', start: `${DAY}T09:00`, end: `${DAY}T10:00` },
  { professionalId: 11, professionalName: 'Davi', start: `${DAY}T14:00`, end: `${DAY}T15:00` },
];

/** Os parâmetros de consulta como texto (o que a ação montou). */
const text = (value: unknown): string | undefined => (value === undefined ? undefined : String(value));

/**
 * O servidor de mentira: a agenda é uma lista mutável por teste. Cada dublê é um `vi.fn` com a assinatura de antes
 * (\`list(query)\`, \`move(id, start, professionalId)\`...); as ações (\`mockAction\`) o chamam com os parâmetros que
 * montaram, lidos na hora (\`holdCalls(server.api, 'list')\` segura as consultas).
 */
export function serve(visits: VisitRow[]) {
  const api = {
    list: vi.fn(async (q: ScheduleQuery): Promise<VisitRow[]> =>
      visits.filter(
        (v) =>
          v.unitId === q.unitId && v.start.slice(0, 10) >= q.from && v.start.slice(0, 10) <= q.to && (!q.statuses || q.statuses.split(',').includes(v.status)),
      ),
    ),
    get: vi.fn(async (id: number): Promise<VisitRow> => {
      const found = visits.find((v) => v.id === id);
      if (!found) throw new ApiError(404, { code: 'nao_encontrado', message: 'Atendimento não encontrado.' });
      return found;
    }),
    move: vi.fn(async (id: number, start: string, professionalId: number): Promise<VisitRow> => ({
      ...visits.find((v) => v.id === id)!,
      start,
      professionalId,
    })),
    advance: vi.fn(async (id: number, status: VisitStatus, _note: string): Promise<VisitRow> => ({ ...visits.find((v) => v.id === id)!, status })),
    saveNotes: vi.fn(async (id: number, notes: string): Promise<VisitRow> => ({ ...visits.find((v) => v.id === id)!, notes })),
    create: vi.fn(async (visit: NewVisit): Promise<VisitRow> => visitOf(visit)),
    free: vi.fn(async (_unitId: number, _date: string, _serviceIds: readonly number[], _professionalId?: number): Promise<FreeSlot[]> => SLOTS),
    units: vi.fn(async (): Promise<Unit[]> => UNITS),
    users: vi.fn(async (): Promise<User[]> => USERS),
    categories: vi.fn(async (): Promise<ServiceCategory[]> => CATEGORIES),
    services: vi.fn(async (): Promise<Service[]> => SERVICES),
  };
  mockAction(VisitQuery, async (action) => {
    const q = action.queryParams;
    const query: ScheduleQuery = { unitId: Number(q['unidade']), from: text(q['de'])!, to: text(q['ate'])! };
    if (q['profissional'] !== undefined) query.professionalId = Number(q['profissional']);
    if (q['tipo'] !== undefined) query.kind = text(q['tipo']);
    if (q['situacao'] !== undefined) query.statuses = text(q['situacao']);
    return { visits: await api.list(query) };
  });
  mockAction(VisitGet, async (action) => ({ visit: await api.get(Number(action.pathParams['id'])) }));
  mockAction(VisitUpdate, async (action) => {
    const id = Number(action.pathParams['id']);
    const body = action.body as VisitUpdate.Fields;
    return { visit: body.notes !== undefined ? await api.saveNotes(id, body.notes) : await api.move(id, body.start!, body.professionalId!) };
  });
  mockAction(VisitEventCreate, async (action) => {
    const body = action.body as VisitEventCreate.Fields;
    return { visit: await api.advance(Number(action.pathParams['id']), body.status, body.note ?? '') };
  });
  mockAction(VisitCreate, async (action) => ({ visit: await api.create(action.body as VisitCreate.Fields) }));
  mockAction(FreeSlotQuery, async (action) => {
    const q = action.queryParams;
    const ids = String(q['servicos'] ?? '')
      .split(',')
      .filter(Boolean)
      .map(Number);
    const args: [number, string, number[]] = [Number(q['unidade']), text(q['data'])!, ids];
    return { slots: await (q['profissional'] === undefined ? api.free(...args) : api.free(...args, Number(q['profissional']))) };
  });
  mockAction(UnitQuery, async () => ({ units: await api.units() }));
  mockAction(UserQuery, async () => ({ users: await api.users() }));
  mockAction(ServiceCategoryQuery, async () => ({ categories: await api.categories() }));
  mockAction(ServiceQuery, async () => ({ services: await api.services() }));
  return {
    api,
    ...api,
    customer: mockAction(CustomerGet, (action) => {
      if (Number(action.pathParams['id']) !== CUSTOMER.id) throw new ApiError(404, { code: 'nao_encontrado', message: 'Tutor não encontrado.' });
      return { customer: CUSTOMER as CustomerRow };
    }),
    petsOf: mockAction(CustomerPetQuery, () => ({ pets: PETS as PetRow[] })),
    search: mockAction(CustomerQuery, () => ({ page: { items: [CUSTOMER as CustomerRow], total: 1, page: 0, size: 25 } })),
  };
}

/** A linha de um atendimento novo (o que o servidor devolveria). */
function visitOf(draft: NewVisit): VisitRow {
  return visit(900, draft.start, draft.start, draft.professionalId, {
    unitId: draft.unitId,
    petId: draft.petId,
    serviceIds: draft.serviceIds,
    notes: draft.notes,
  });
}
