/*
 * Agenda: dia e semana com os filtros no endereço, remarcar arrastando (otimista; volta no 409),
 * situações pelo menu do cartão. O vocabulário e os cálculos puros estão em `schedule-board.test.ts`; o diálogo do
 * atendimento, em `schedule-visit.test.ts`.
 * O servidor é substituído nas ações da agenda (`mockAction`, ver `serve`).
 */
import { ApiError } from 'petshop-frontend-presentation/domain';
import { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { addDays, ScheduleScope, weekLabel, weekStart, type VisitRow } from 'petshop-frontend-presentation/schedule';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdCalls, screenOf, sessionOf, startPetshop, type Harness } from './harness';
import { DAY, serve, TODAY, visit } from './schedule.fixture';

/** Texto sem os espaços inquebráveis do formatador de moeda. */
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
  it('link colado: o dia, uma coluna por profissional, cartões em faixas e o endereço mantido', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf('manager') });
    const scope = scheduleOf(h);
    expect(scope).toBeInstanceOf(ScheduleScope);
    expect(h.history.token).toBe(`/store/schedule?aga=${DAY}`);
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ unitId: 1, from: DAY, to: DAY }));
    // Edu trabalha em duas unidades e não tem atendimento aqui: fica de fora
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    const [first, second] = scope.columns[1]!.cards;
    expect([first!.lane, first!.lanes, second!.lane, second!.lanes]).toEqual([0, 2, 1, 2]);
    expect(scope.summary).toBe('3 atendimentos · 1 cancelado');
    expect(scope.dayStart).toBe(8 * 60);
    expect(scope.dayEnd).toBe(18 * 60);
    expect(scope.canCreate).toBe(true);
    h.release();
  });

  it('semana: sete colunas de segunda a domingo', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}&agb=week`, { session: sessionOf() });
    const scope = scheduleOf(h);
    expect(scope.columns).toHaveLength(7);
    expect(scope.columns[0]!.day).toBe(weekStart(DAY));
    expect(scope.dateLabel).toBe(weekLabel(DAY));
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ from: weekStart(DAY), to: addDays(weekStart(DAY), 6) }));
    h.release();
  });

  it('parâmetros inválidos saem do endereço', async () => {
    const h = await startPetshop('/store/schedule?aga=2026-13-40&agb=month&agc=abc&agd=xpto', { session: sessionOf() });
    expect(h.history.token).toBe('/store/schedule');
    expect(scheduleOf(h).date).toBeUndefined();
    expect(scheduleOf(h).shownDate).toBe(TODAY);
    h.release();
  });

  it('andar, hoje, visão e filtros: estado + endereço, sem trocar de tela', async () => {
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

  it('respostas que se cruzam: fica a do último pedido (regra 6)', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    const held = holdCalls(server.api, 'list');
    await scope.onShift(1); // um dia: sem atendimentos
    await scope.onShift(-1); // volta ao dia com atendimentos
    await h.settle();
    const [a, b, c, d] = held.calls;
    // libera ao contrário: a resposta do primeiro pedido chega por último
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

  it('a unidade trocada na casca recarrega a agenda', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    expect(server.list).toHaveBeenCalledWith(expect.objectContaining({ unitId: 2, from: DAY }));
    expect(scheduleOf(h).total).toBe(0);
    h.release();
  });

  it('banho e tosa vê só a própria coluna e não agenda', async () => {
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

describe('reagendar arrastando', () => {
  it('o cartão vai na hora para o lugar novo e fica com a resposta do servidor', async () => {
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
    const moving = carla.onDropVisit(1, 14 * 60 + 7); // 14:07 encaixa em 14:00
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

  it('conflito (409): o cartão volta e o motivo aparece', async () => {
    const h = await startPetshop(`/store/schedule?aga=${DAY}`, { session: sessionOf() });
    const scope = scheduleOf(h);
    server.move.mockRejectedValue(new ApiError(409, { code: 'conflict', message: 'Conflito: Davi já tem atendimento das 09:00 às 10:00.' }));
    const card = scope.columns[1]!.cards.find((c) => c.id === 2)!;
    await scope.columns[1]!.onDropVisit(2, 9 * 60);
    await h.settle();
    expect(cardsOf(scope)).toEqual(['Carla: 3', 'Davi: 1,2']);
    expect(scope.columns[1]!.cards.find((c) => c.id === 2)).toBe(card); // o mesmo cartão (regra 16)
    expect(card.timeLabel).toBe('09:30 – 10:30');
    expect(card.pending).toBe(false);
    expect(h.scope.alert?.title).toBe('Não foi possível remarcar');
    expect(h.scope.alert?.message).toContain('Conflito');
    h.release();
  });

  it('na semana, soltar noutro dia muda a data e mantém o profissional', async () => {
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

describe('menu do cartão', () => {
  it('as próximas situações e o avanço', async () => {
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
