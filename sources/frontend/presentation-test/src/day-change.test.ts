/*
 * The day turning over with the application open, with the application clock controlled (`Clock.use`): the screens
 * that show "today" move to the new day when the renderer calls `checkDay` (focus, tap, minute by
 * minute) or on the next trip; with a dialog on top (an edit), nothing reloads on its own.
 */
import { CashRegisterQuery, DashboardGet } from 'petshop-shared-api';
import type { CashScope } from 'petshop-frontend-presentation/cash';
import type { DashboardData } from 'petshop-frontend-presentation/dashboard';
import { Clock } from 'petshop-frontend-presentation/infra';
import { ScheduleNewScope, type ScheduleScope } from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf, sessionOf, startPetshop } from './harness';
import { serve } from './schedule.fixture';

/** The application clock: 04/12/2026, 23:50 (local time); `advance` goes past midnight. */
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
  it('with no date in the address, follows the new day after midnight (and so do the reminders)', async () => {
    const server = serve([]);
    const h = await startPetshop('/store/schedule', { session: sessionOf() });
    const schedule = screenOf(h) as ScheduleScope;
    expect(schedule.today).toBe('2026-12-04');
    expect(schedule.shownDate).toBe('2026-12-04');

    // before midnight: nothing changes, nothing is requested
    const calls = server.list.mock.calls.length;
    advance(5); // 23:55
    h.app.checkDay();
    await h.settle();
    expect(server.list.mock.calls.length).toBe(calls);

    advance(10); // 00:05 on the 5th
    h.app.checkDay();
    await h.settle();
    expect(schedule.today).toBe('2026-12-05');
    expect(schedule.shownDate).toBe('2026-12-05');
    expect(h.history.token).toBe('/store/schedule');
    const asked = server.list.mock.calls.slice(calls).map(([query]) => query);
    expect(asked).toContainEqual(expect.objectContaining({ from: '2026-12-05', to: '2026-12-05' }));
    expect(asked).toContainEqual(expect.objectContaining({ from: '2026-12-05', to: '2026-12-06', statuses: 'scheduled' }));
    expect(screenOf(h)).toBe(schedule); // the same screen, updated in place
    h.release();
  });

  it('the chosen date that became today leaves the address', async () => {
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

  it('with the new booking open, nothing reloads on its own; going back to the schedule rereads the clock', async () => {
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
    expect(server.list.mock.calls.length).toBe(calls); // the schedule underneath stayed as it was
    expect(schedule.today).toBe('2026-12-04');
    expect(wizard.today).toBe('2026-12-05'); // the wizard only moves the date limit

    await wizard.onClose();
    await h.settle();
    expect(h.history.token).toBe('/store/schedule');
    expect(schedule.shownDate).toBe('2026-12-05');
    expect(server.list.mock.calls.slice(calls).map(([query]) => query)).toContainEqual(expect.objectContaining({ from: '2026-12-05' }));
    h.release();
  });

  it('a detached screen no longer gets the notice', async () => {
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
  it('today\'s register moves to the new day\'s', async () => {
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
  it('reloads on the new day', async () => {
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
