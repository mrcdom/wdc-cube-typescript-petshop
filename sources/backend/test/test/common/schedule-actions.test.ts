/*
 * O assunto `schedule` (agenda e serviços) pelas ações, de ponta a ponta: o cliente das ações (`petshop-shared-api`, com o
 * transporte padrão sobre `fetch`) contra o servidor da rodada (worker em memória, SQL, Nest). Confere o Outcome e
 * os erros estruturados (`is` e `reason`).
 */
import {
  DEMO_PASSWORD,
  FreeSlotQuery,
  RestError,
  RestErrors,
  ServiceCategoryQuery,
  ServiceCreate,
  ServicePriceUpdate,
  ServiceQuery,
  ServiceUpdate,
  SessionCreate,
  VisitCreate,
  VisitEventCreate,
  VisitGet,
  VisitQuery,
  VisitUpdate,
  type Session,
} from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Base própria: só os pedidos das ações vão à API em processo. */
const BASE = 'http://agenda.teste/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://agenda.teste', 'http://localhost'), init)) : realFetch(url, init),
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

describe('schedule por ações', () => {
  it('agenda: livres, agendar (201), conflito, mover, avançar a situação, ler', async () => {
    const session = await signIn();
    const day = '2026-12-10';
    const { slots } = await new FreeSlotQuery().unit(1).date(day).services([26]).run(session);
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const fields = { unitId: 1, petId: 1, serviceIds: [26], professionalId: slot.professionalId, start: slot.start, notes: '' };
    const created = await new VisitCreate().fields(fields).run(session);
    expect(created.status).toBe(201);
    expect(created.visit).toMatchObject({ status: 'agendado', end: slot.end });
    const overlap = await failureOf(new VisitCreate().fields({ ...fields, petId: 2 }).run(session));
    expect(overlap.is(VisitCreate.Errors.Overlap)).toBe(true);
    expect(overlap.reason).toBe('schedule.overlap');

    const { visits } = await new VisitQuery().unit(1).from(day).professional(slot.professionalId).run(session);
    const other = visits.find((v) => v.id !== created.visit.id && v.status !== 'cancelado' && v.category !== 'hospedagem')!;
    const moved = await failureOf(new VisitUpdate().id(created.visit.id).start(other.start).run(session));
    expect(moved.is(VisitUpdate.Errors.Overlap)).toBe(true);
    const noted = await new VisitUpdate().id(created.visit.id).notes('Cuidado.').run(session);
    expect(noted.visit.notes).toBe('Cuidado.');

    const refused = await failureOf(new VisitEventCreate().id(created.visit.id).status('entregue').run(session));
    expect(refused.is(VisitEventCreate.Errors.Transition)).toBe(true);
    const confirmed = await new VisitEventCreate().id(created.visit.id).status('confirmado').run(session);
    expect(confirmed.status).toBe(201);
    expect(confirmed.visit.events.map((e) => e.status)).toEqual(['agendado', 'confirmado']);
    expect((await new VisitGet().id(created.visit.id).run(session)).visit.status).toBe('confirmado');
  });

  it('agenda: erros com reason (intervalo, inexistente, serviços)', async () => {
    const session = await signIn();
    const range = await failureOf(new VisitQuery().unit(1).from('2026-01-01').to('2026-12-01').run(session));
    expect(range.is(VisitQuery.Errors.RangeMax)).toBe(true);
    expect(range.status).toBe(400);
    const order = await failureOf(new VisitQuery().unit(1).from('2026-12-10').to('2026-12-01').run(session));
    expect(order.is(VisitQuery.Errors.RangeOrder)).toBe(true);
    const missing = await failureOf(new VisitGet().id(999_999).run(session));
    expect(missing.is(VisitGet.Errors.NotFound)).toBe(true);
    expect(missing.reason).toBe('schedule.visit_not_found');
    const none = await failureOf(new FreeSlotQuery().unit(1).services([]).run(session));
    expect(none.is(FreeSlotQuery.Errors.ServiceRequired)).toBe(true);
    const field = await failureOf(new VisitCreate().fields({ unitId: 1, petId: 1, serviceIds: [26], professionalId: 1, start: 'x', notes: '' }).run(session));
    expect(field.is(RestErrors.Validation)).toBe(true);
  });

  it('serviços: categorias, listar, incluir (201), alterar, preços; perfil e inexistente', async () => {
    const session = await signIn();
    const { categories } = await new ServiceCategoryQuery().run(session);
    expect(categories.length).toBeGreaterThan(0);
    const { services } = await new ServiceQuery().category('banho').run(session);
    expect(services.length).toBeGreaterThan(0);
    expect(services.every((s) => s.category === 'banho')).toBe(true);
    const prices = { P: 1000, M: 2000, G: 3000, GG: 4000 };
    const created = await new ServiceCreate().fields({ category: 'banho', name: 'Hidratação', minutes: 40, prices }).run(session);
    expect(created.status).toBe(201);
    expect(created.service.color).toMatch(/^#/);
    const updated = await new ServiceUpdate().id(created.service.id).minutes(50).run(session);
    expect(updated.service.minutes).toBe(50);
    const saved = await new ServicePriceUpdate().prices([{ id: created.service.id, prices: { ...prices, P: 1100 } }]).run(session);
    expect(saved.services[0]!.prices.P).toBe(1100);

    const missing = await failureOf(new ServiceUpdate().id(999_999).minutes(50).run(session));
    expect(missing.is(ServiceUpdate.Errors.NotFound)).toBe(true);
    const unknown = await failureOf(new ServicePriceUpdate().prices([{ id: 999_999, prices }]).run(session));
    expect(unknown.is(ServicePriceUpdate.Errors.ServiceMissing)).toBe(true);
    const groomer = await signIn('kleber');
    const forbidden = await failureOf(new ServiceUpdate().id(created.service.id).minutes(60).run(groomer));
    expect(forbidden.is(RestErrors.Forbidden)).toBe(true);
  });
});
