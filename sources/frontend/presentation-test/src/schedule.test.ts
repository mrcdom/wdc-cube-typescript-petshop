/*
 * Schedule: day and week with the filters in the address, rescheduling by dragging (optimistic; reverts on 409),
 * statuses through the card menu. The vocabulary and the pure calculations are in `schedule-board.test.ts`; the
 * visit dialog, in `schedule-visit.test.ts`.
 * The server is replaced in the schedule actions (`mockAction`, see `serve`).
 */
import { ApiError } from 'petshop-frontend-presentation/domain';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { addDays, ScheduleScope, weekLabel, weekStart, type VisitRow } from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdCalls, screenOf, sessionOf, startPetshop, type Harness } from './harness';
import { DAY, serve, TODAY, visit } from './schedule.fixture';

/** Text without the currency formatter's non-breaking spaces. */
const plain = (text: string | undefined) => text?.replace(/\s/g, ' ');
const scheduleOf = (h: Harness) => screenOf(h) as ScheduleScope;
const cardsOf = (scope: ScheduleScope) => scope.columns.map((c) => `${c.title}: ${c.cards.map((card) => card.id).join(',')}`);

let visits: VisitRow[];
let server: ReturnType<typeof serve>;

beforeEach(() => {
  visits = [
    visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11),
    visit(2, `${DAY}T09:30`, `${DAY}T10:30`, 11),
    visit(3, `${DAY}T11:00`, `${DAY}T11:30`, 10, { serviceIds: [3], category: 'consultation', serviceNames: ['Consulta clínica'], color: '#e0803a' }),
    visit(4, `${DAY}T15:00`, `${DAY}T16:00`, 11, { status: 'cancelled' }),
  ];
  server = serve(visits);
});

afterEach(() => vi.restoreAllMocks());

describe('schedule', () => {
  it('pasted link: the day, one column per professional, cards in lanes and the address kept', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf('manager') });
    const scope = scheduleOf(h);
    expect(scope).toBeInstanceOf(ScheduleScope);
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ unitId: 1, from: DAY, to: DAY }));
    // Edu works in two units and has no visit here: left out
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    const [first, second] = scope.columns[1]!.cards;
    expect([first!.lane, first!.lanes, second!.lane, second!.lanes]).toEqual([0, 2, 1, 2]);
    expect(scope.summary).toBe('3 atendimentos · 1 cancelado');
    expect(scope.dayStart).toBe(8 * 60);
    expect(scope.dayEnd).toBe(18 * 60);
    expect(scope.canCreate).toBe(true);
    h.release();
  });

  it('week: seven columns from Monday to Sunday', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}&agb=week`, { session: sessionOf() });
    const scope = scheduleOf(h);
    expect(scope.columns).toHaveLength(7);
    expect(scope.columns[0]!.day).toBe(weekStart(DAY));
    expect(scope.dateLabel).toBe(weekLabel(DAY));
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ from: weekStart(DAY), to: addDays(weekStart(DAY), 6) }));
    h.release();
  });

  it('invalid parameters leave the address', async () => {
    const h = await startPetshop('/store/schedule?aga=2026-13-40&agb=month&agc=abc&agd=xpto', { session: sessionOf() });
    expect(h.history.token).toBe('/store/schedule');
    expect(scheduleOf(h).date).toBeUndefined();
    expect(scheduleOf(h).shownDate).toBe(TODAY);
    h.release();
  });

  it('stepping, today, view and filters: state + address, without changing screen', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    await scope.onShift(1);
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule?aga=${addDays(DAY, 1)}`);
    await scope.onPickView('week');
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule?aga=${addDays(DAY, 1)}&agb=week`);
    const davi = scope.professionals.findIndex((o) => o.value === 11);
    await scope.onPickProfessional(davi);
    await scope.onPickKind(scope.kinds.findIndex((o) => o.value === 'bath'));
    await h.settle();
    expect(h.history.token).toBe(`/store/schedule?aga=${addDays(DAY, 1)}&agb=week&agc=11&agd=bath`);
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ professionalId: 11, kind: 'bath' }));
    await scope.onToday();
    await h.settle();
    expect(h.history.token).toBe('/store/schedule?agb=week&agc=11&agd=bath');
    expect(screenOf(h)).toBe(scope);
    h.release();
  });

  it('crossing responses: the last request\'s wins (rule 6)', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    const held = holdCalls(server.api, 'list');
    await scope.onShift(1); // one day: no visits
    await scope.onShift(-1); // back to the day with visits
    await h.settle();
    const [a, b, c, d] = held.calls;
    // releases in reverse: the first request's response arrives last
    c!.release();
    d!.release();
    await h.settle();
    a!.release();
    b!.release();
    await h.settle();
    held.restore();
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    h.release();
  });

  it('the unit switched in the shell reloads the schedule', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ unitId: 2, from: DAY }));
    expect(scheduleOf(h).total).toBe(0);
    h.release();
  });

  it('a groomer sees only their own column and does not book', async () => {
    const session = sessionOf('groomer');
    session.user.id = 11;
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session });
    const scope = scheduleOf(h);
    expect(cardsOf(scope)).toEqual(['Davi: 1,2']);
    expect(scope.canCreate).toBe(false);
    expect(scope.canFilterProfessional).toBe(false);
    expect(scope.columns[0]!.cards[0]!.movable).toBe(false);
    h.release();
  });
});

describe('rescheduling by dragging', () => {
  it('the card goes right away to the new spot and keeps the server\'s response', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    let finish = (_row: VisitRow) => {};
    server.move.mockImplementation(
      (id, start, professionalId) =>
        new Promise(
          (resolve) => (finish = () => resolve({ ...visits.find((v) => v.id === id)!, start, end: `${DAY}T15:00`, professionalId, professionalName: 'Carla' })),
        ),
    );
    const carla = scope.columns[0]!;
    const moving = carla.onDropVisit(1, 14 * 60 + 7); // 14:07 snaps to 14:00
    await h.settle();
    expect(cardsOf(scope)).toEqual(['Carla: 3,1', 'Davi: 2']);
    const card = carla.cards.find((c) => c.id === 1)!;
    expect(card.pending).toBe(true);
    expect(card.timeLabel).toBe('14:00 – 15:00');
    expect(server.move).toHaveBeenCalledWith(1, `${DAY}T14:00`, 10);
    finish(visits[0]!);
    await moving;
    await h.settle();
    expect(card.pending).toBe(false);
    expect(card.professionalName).toBe('Carla');
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    h.release();
  });

  it('conflict (409): the card goes back and the reason shows', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    server.move.mockRejectedValue(new ApiError(409, { code: 'conflict', message: 'Conflito: Davi já tem atendimento das 09:00 às 10:00.' }));
    const card = scope.columns[1]!.cards.find((c) => c.id === 2)!;
    await scope.columns[1]!.onDropVisit(2, 9 * 60);
    await h.settle();
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    expect(scope.columns[1]!.cards.find((c) => c.id === 2)).toBe(card); // the same card (rule 16)
    expect(card.timeLabel).toBe('09:30 – 10:30');
    expect(card.pending).toBe(false);
    expect(h.scope.alert?.title).toBe('Não foi possível remarcar');
    expect(h.scope.alert?.message).toContain('Conflito');
    h.release();
  });

  it('in the week, dropping on another day changes the date and keeps the professional', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}&agb=week`, { session: sessionOf() });
    const scope = scheduleOf(h);
    server.move.mockImplementation(async (id, start, professionalId) => ({
      ...visits.find((v) => v.id === id)!,
      start,
      end: start.replace('10:00', '11:00'),
      professionalId,
    }));
    const next = scope.columns.find((c) => c.day === addDays(DAY, 1)) ?? scope.columns[0]!;
    await next.onDropVisit(1, 10 * 60);
    await h.settle();
    expect(server.move).toHaveBeenCalledWith(1, `${next.day}T10:00`, 11);
    h.release();
  });
});

describe('card menu', () => {
  it('the next statuses and the advance', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    const card = scope.columns[1]!.cards[0]!;
    expect(card.steps.map((s) => s.status)).toEqual(['confirmed', 'in_progress', 'cancelled']);
    server.advance.mockImplementation(async (id, status) => ({ ...visits.find((v) => v.id === id)!, status }));
    await card.onAdvance('confirmed');
    await h.settle();
    expect(card.status).toBe('confirmed');
    expect(card.statusLabel).toBe('Confirmado');
    expect(card.steps.map((s) => s.status)).toEqual(['in_progress', 'cancelled']);
    h.release();
  });
});
