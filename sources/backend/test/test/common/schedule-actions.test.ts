/*
 * The `schedule` subject (schedule and services) via actions, end to end: the actions client (`petshop-shared-api`,
 * with the default transport over `fetch`) against the run's server (SQL on PGlite or PostgreSQL, Nest). Checks the Outcome
 * and the structured errors (`is` and `reason`).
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

/** Own base: only the actions' requests go to the in-process API. */
const BASE = 'http://schedule.test/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://schedule.test', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate({ fields: { login, password: DEMO_PASSWORD } }).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`expected RestError, got ${String(caught)}`);
  return caught;
}

describe('schedule via actions', () => {
  it('schedule: free slots, book (201), conflict, move, advance the status, read', async () => {
    const session = await signIn();
    const day = '2026-12-10';
    const { slots } = await new FreeSlotQuery({ unit: 1, date: day, services: [26] }).run(session);
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const fields = { unitId: 1, petId: 1, serviceIds: [26], professionalId: slot.professionalId, start: slot.start, notes: '' };
    const created = await new VisitCreate({ fields }).run(session);
    expect(created.status).toBe(201);
    expect(created.visit).toMatchObject({ status: 'scheduled', end: slot.end });
    const overlap = await failureOf(new VisitCreate({ fields: { ...fields, petId: 2 } }).run(session));
    expect(overlap.is(VisitCreate.Errors.Overlap)).toBe(true);
    expect(overlap.reason).toBe('schedule.overlap');

    const { visits } = await new VisitQuery({ unit: 1, from: day, professional: slot.professionalId }).run(session);
    const other = visits.find((v) => v.id !== created.visit.id && v.status !== 'cancelled' && v.category !== 'boarding')!;
    const moved = await failureOf(new VisitUpdate({ id: created.visit.id, fields: { start: other.start } }).run(session));
    expect(moved.is(VisitUpdate.Errors.Overlap)).toBe(true);
    const noted = await new VisitUpdate({ id: created.visit.id, fields: { notes: 'Cuidado.' } }).run(session);
    expect(noted.visit.notes).toBe('Cuidado.');

    const refused = await failureOf(new VisitEventCreate({ id: created.visit.id, fields: { status: 'picked_up' } }).run(session));
    expect(refused.is(VisitEventCreate.Errors.Transition)).toBe(true);
    const confirmed = await new VisitEventCreate({ id: created.visit.id, fields: { status: 'confirmed' } }).run(session);
    expect(confirmed.status).toBe(201);
    expect(confirmed.visit.events.map((e) => e.status)).toEqual(['scheduled', 'confirmed']);
    expect((await new VisitGet({ id: created.visit.id }).run(session)).visit.status).toBe('confirmed');
  });

  it('schedule: errors with reason (range, missing, services)', async () => {
    const session = await signIn();
    const range = await failureOf(new VisitQuery({ unit: 1, from: '2026-01-01', to: '2026-12-01' }).run(session));
    expect(range.is(VisitQuery.Errors.RangeMax)).toBe(true);
    expect(range.status).toBe(400);
    const order = await failureOf(new VisitQuery({ unit: 1, from: '2026-12-10', to: '2026-12-01' }).run(session));
    expect(order.is(VisitQuery.Errors.RangeOrder)).toBe(true);
    const missing = await failureOf(new VisitGet({ id: 999_999 }).run(session));
    expect(missing.is(VisitGet.Errors.NotFound)).toBe(true);
    expect(missing.reason).toBe('schedule.visit_not_found');
    const none = await failureOf(new FreeSlotQuery({ unit: 1, services: [] }).run(session));
    expect(none.is(FreeSlotQuery.Errors.ServiceRequired)).toBe(true);
    const field = await failureOf(
      new VisitCreate({ fields: { unitId: 1, petId: 1, serviceIds: [26], professionalId: 1, start: 'x', notes: '' } }).run(session),
    );
    expect(field.is(RestErrors.Validation)).toBe(true);
  });

  it('services: categories, list, create (201), update, prices; profile and missing', async () => {
    const session = await signIn();
    const { categories } = await new ServiceCategoryQuery().run(session);
    expect(categories.length).toBeGreaterThan(0);
    const { services } = await new ServiceQuery({ category: 'bath' }).run(session);
    expect(services.length).toBeGreaterThan(0);
    expect(services.every((s) => s.category === 'bath')).toBe(true);
    const prices = { S: 1000, M: 2000, L: 3000, XL: 4000 };
    const created = await new ServiceCreate({ fields: { category: 'bath', name: 'Hydration', minutes: 40, prices } }).run(session);
    expect(created.status).toBe(201);
    expect(created.service.color).toMatch(/^#/);
    const updated = await new ServiceUpdate({ id: created.service.id, fields: { minutes: 50 } }).run(session);
    expect(updated.service.minutes).toBe(50);
    const saved = await new ServicePriceUpdate({ prices: [{ id: created.service.id, prices: { ...prices, S: 1100 } }] }).run(session);
    expect(saved.services[0]!.prices.S).toBe(1100);

    const missing = await failureOf(new ServiceUpdate({ id: 999_999, fields: { minutes: 50 } }).run(session));
    expect(missing.is(ServiceUpdate.Errors.NotFound)).toBe(true);
    const unknown = await failureOf(new ServicePriceUpdate({ prices: [{ id: 999_999, prices }] }).run(session));
    expect(unknown.is(ServicePriceUpdate.Errors.ServiceMissing)).toBe(true);
    const groomer = await signIn('kleber');
    const forbidden = await failureOf(new ServiceUpdate({ id: created.service.id, fields: { minutes: 60 } }).run(groomer));
    expect(forbidden.is(RestErrors.Forbidden)).toBe(true);
  });
});
