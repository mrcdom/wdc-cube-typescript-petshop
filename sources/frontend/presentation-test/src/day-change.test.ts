/*
 * A virada do dia com o aplicativo aberto, com o relógio da aplicação controlado (`Clock.use`): as telas
 * que mostram "hoje" passam ao dia novo quando o renderer chama `checkDay` (foco, toque, de minuto em
 * minuto) ou na próxima viagem; com um diálogo por cima (uma edição), nada se recarrega sozinho.
 */
import { CashRegisterQuery, DashboardGet } from 'petshop-shared-api';
import type { CashScope } from 'petshop-frontend-presentation/cash';
import type { DashboardData } from 'petshop-frontend-presentation/dashboard';
import { Clock } from 'petshop-frontend-presentation/infra';
import { ScheduleNewScope, type ScheduleScope } from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';
import { serve } from './schedule.fixture';

/** O relógio da aplicação: 04/12/2026, 23:50 (hora local); `advance` passa da meia-noite. */
let now = new Date(2026, 11, 4, 23, 50);
const advance = (minutes: number) => (now = new Date(now.getTime() + minutes * 60_000));

beforeEach(() => {
  now = new Date(2026, 11, 4, 23, 50);
  Clock.INSTANCE.use(() => now);
});
afterEach(() => {
  Clock.INSTANCE.use();
  vi.restoreAllMocks();
});

describe('schedule', () => {
  it('sem data no endereço, segue o dia novo depois da meia-noite (e os lembretes também)', async () => {
    const server = serve([]);
    const h = await startPetshop('/store/schedule', { session: sessionOf() });
    const schedule = screenOf(h) as ScheduleScope;
    expect(schedule.today).toBe('2026-12-04');
    expect(schedule.shownDate).toBe('2026-12-04');

    // antes da meia-noite: nada muda, nada se pede
    const calls = server.list.mock.calls.length;
    advance(5); // 23:55
    h.app.checkDay();
    await h.settle();
    expect(server.list.mock.calls.length).toBe(calls);

    advance(10); // 00:05 do dia 5
    h.app.checkDay();
    await h.settle();
    expect(schedule.today).toBe('2026-12-05');
    expect(schedule.shownDate).toBe('2026-12-05');
    expect(h.history.token).toBe('/store/schedule');
    const asked = server.list.mock.calls.slice(calls).map(([query]) => query);
    expect(asked).toContainEqual(expect.objectContaining({ from: '2026-12-05', to: '2026-12-05' }));
    expect(asked).toContainEqual(expect.objectContaining({ from: '2026-12-05', to: '2026-12-06', statuses: 'scheduled' }));
    expect(screenOf(h)).toBe(schedule); // a mesma tela, atualizada no lugar
    h.release();
  });

  it('a data escolhida que virou hoje sai do endereço', async () => {
    serve([]);
    const h = await startPetshop('/store/schedule?aga=2026-12-05', { session: sessionOf() });
    const schedule = screenOf(h) as ScheduleScope;
    expect(schedule.shownDate).toBe('2026-12-05');
    advance(15);
    h.app.checkDay();
    await h.settle();
    expect(schedule.date).toBeUndefined();
    expect(schedule.shownDate).toBe('2026-12-05');
    expect(h.history.token).toBe('/store/schedule');
    h.release();
  });

  it('com o novo agendamento aberto, nada se recarrega sozinho; a volta à agenda relê o relógio', async () => {
    const server = serve([]);
    const h = await startPetshop('/store/schedule', { session: sessionOf() });
    const schedule = screenOf(h) as ScheduleScope;
    await schedule.onNew();
    await h.settle();
    const wizard = h.scope.dialog as ScheduleNewScope;
    expect(wizard).toBeInstanceOf(ScheduleNewScope);
    const calls = server.list.mock.calls.length;

    advance(15);
    h.app.checkDay();
    await h.settle();
    expect(server.list.mock.calls.length).toBe(calls); // a agenda por baixo ficou como estava
    expect(schedule.today).toBe('2026-12-04');
    expect(wizard.today).toBe('2026-12-05'); // o assistente só move o limite das datas

    await wizard.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/schedule');
    expect(schedule.shownDate).toBe('2026-12-05');
    expect(server.list.mock.calls.slice(calls).map(([query]) => query)).toContainEqual(expect.objectContaining({ from: '2026-12-05' }));
    h.release();
  });

  it('uma tela solta não recebe mais o aviso', async () => {
    const server = serve([]);
    const h = await startPetshop('/store/schedule', { session: sessionOf() });
    h.release();
    const calls = server.list.mock.calls.length;
    advance(15);
    h.app.checkDay();
    await h.settle();
    expect(server.list.mock.calls.length).toBe(calls);
  });
});

describe('cashier', () => {
  it('o caixa de hoje passa ao do dia novo', async () => {
    const list = mockAction(CashRegisterQuery, () => ({ registers: [] }));
    const h = await startPetshop('/store/cash', { session: sessionOf('cashier') });
    const cash = screenOf(h) as CashScope;
    expect(cash.day).toBe('2026-12-04');
    advance(15);
    h.app.checkDay();
    await h.settle();
    expect(cash.today).toBe('2026-12-05');
    expect(cash.day).toBe('2026-12-05');
    expect(cash.isToday).toBe(true);
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ queryParams: { unit: 1, date: '2026-12-05' } }));
    expect(h.history.token).toBe('/store/cash');
    h.release();
  });
});

describe('dashboard', () => {
  it('recarrega no dia novo', async () => {
    const data: DashboardData = {
      date: '2026-12-04',
      units: [1],
      visits: { total: 0, done: 0, inProgress: 0, upcoming: 0, cancelled: 0 },
      occupancy: 0,
      sales: { count: 0, revenue: 0, ticket: 0 },
      goal: { monthly: 1, achieved: 0, ratio: 0 },
      daily: [],
      topProducts: [],
      campaigns: [],
      next: [],
      alerts: { lowStock: 0, expiring: 0 },
    };
    const load = mockAction(DashboardGet, () => ({ dashboard: data }));
    const h = await startPetshop('/store/dashboard', { session: sessionOf('manager') });
    expect(load).toHaveBeenCalledTimes(1);
    advance(15);
    h.app.checkDay();
    await h.settle();
    expect(load).toHaveBeenCalledTimes(2);
    h.release();
  });
});
