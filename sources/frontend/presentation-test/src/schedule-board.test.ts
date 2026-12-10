/*
 * Agenda sem navegação: o vocabulário de datas e faixas e os cálculos puros da grade (consulta, horário de
 * funcionamento, colunas, opções, remarcação, troca nos dados em mãos e a montagem da grade).
 */
import {
  addDays,
  assignLanes,
  boardOf,
  endMinuteOf,
  gridRangeOf,
  hoursOf,
  kindOptionsOf,
  laidOut,
  loadSignatureOf,
  movedVisitOf,
  professionalOptionsOf,
  scheduleQueryOf,
  staffOf,
  weekLabel,
  weekStart,
  withVisit,
  type ScheduleLoaded,
} from 'petshop-frontend-presentation/schedule';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, DAY, UNITS, USERS, visit } from './schedule.fixture';

describe('vocabulário', () => {
  it('faixas: sobrepostos lado a lado, grupos independentes', () => {
    expect(
      assignLanes([
        { start: 0, end: 60 },
        { start: 30, end: 90 },
        { start: 60, end: 120 },
        { start: 200, end: 230 },
      ]),
    ).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 2 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it('semana de segunda a domingo', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-30');
    expect(weekStart('2026-12-06')).toBe('2026-11-30');
    expect(weekLabel('2026-12-04')).toBe('30 de novembro a 6 de dezembro de 2026');
  });
});

describe('cálculos da grade', () => {
  it('consulta do dia e da semana; a assinatura muda com o dia de hoje', () => {
    expect(scheduleQueryOf('2026-12-04', undefined, 1, 11, 'banho')).toEqual({
      unitId: 1,
      from: '2026-12-04',
      to: '2026-12-04',
      professionalId: 11,
      kind: 'banho',
    });
    const week = scheduleQueryOf('2026-12-04', 'semana', 1, undefined, undefined);
    expect([week.from, week.to]).toEqual(['2026-11-30', '2026-12-06']);
    expect(loadSignatureOf(week, '2026-12-01')).not.toBe(loadSignatureOf(week, '2026-12-02'));
  });

  it('fim no dia do início; hospedagem que vira o dia vai até a meia-noite', () => {
    expect(endMinuteOf({ start: '2026-12-04T09:00', end: '2026-12-04T10:30' })).toBe(10 * 60 + 30);
    expect(endMinuteOf({ start: '2026-12-04T09:00', end: '2026-12-05T10:00' })).toBe(24 * 60);
  });

  it('horário de funcionamento: feriado fecha; sem dia aberto, a grade é 8h–18h', () => {
    const unit = { ...UNITS[0]!, holidays: ['2026-12-04'], hours: UNITS[0]!.hours.map((h, i) => (i === 6 ? (['09:00', '20:00'] as [string, string]) : h)) };
    expect(hoursOf(unit, '2026-12-04')).toBeUndefined();
    expect(hoursOf(unit, '2026-12-03')).toEqual([8 * 60, 18 * 60]);
    expect(gridRangeOf(unit, ['2026-12-03', '2026-12-05'])).toEqual({ dayStart: 8 * 60, dayEnd: 20 * 60 }); // sábado até 20h
    expect(gridRangeOf(undefined, ['2026-12-03'])).toEqual({ dayStart: 8 * 60, dayEnd: 18 * 60 });
  });

  it('colunas do dia: quem é só da unidade ou tem atendimento nela; banho e tosa vê só a sua', () => {
    const query = scheduleQueryOf(DAY, undefined, 1, undefined, undefined);
    expect(staffOf(USERS, query, [], undefined).map((u) => u.name)).toEqual(['Carla', 'Davi']);
    expect(staffOf(USERS, query, [visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 12)], undefined).map((u) => u.name)).toEqual(['Carla', 'Davi', 'Edu']);
    expect(staffOf(USERS, { ...query, professionalId: 10 }, [], undefined).map((u) => u.name)).toEqual(['Carla']);
    expect(staffOf(USERS, query, [], USERS[2]).map((u) => u.name)).toEqual(['Davi']);
  });

  it('opções dos filtros: "todos" primeiro, só os tipos que a agenda conhece', () => {
    expect(professionalOptionsOf(USERS, 2).map((o) => o.value)).toEqual([undefined, 12]);
    expect(kindOptionsOf([...CATEGORIES, { id: 'outro', name: 'Outro', color: '#000' }]).map((o) => o.value)).toEqual([undefined, 'banho', 'consulta']);
  });

  it('remarcar: encaixa, fica dentro do dia e não sai do lugar à toa', () => {
    const row = visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11);
    expect(movedVisitOf(row, DAY, 9 * 60 + 5, undefined, USERS)).toBeUndefined();
    const moved = movedVisitOf(row, DAY, 23 * 60 + 50, 10, USERS)!;
    expect([moved.start, moved.end, moved.professionalId, moved.professionalName]).toEqual([`${DAY}T23:00`, `${DAY}T24:00`, 10, 'Carla']);
  });

  it('trocar nos dados em mãos: substitui, acrescenta se cai no intervalo, ignora fora dele', () => {
    const a = visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11);
    const loaded = { query: scheduleQueryOf(DAY, undefined, 1, undefined, undefined), visits: [a], reminders: [a] };
    const changed = { ...a, status: 'confirmado' as const };
    expect(withVisit(loaded, changed).visits).toEqual([changed]);
    expect(withVisit(loaded, changed).reminders).toEqual([changed]);
    expect(withVisit(loaded, visit(2, `${DAY}T11:00`, `${DAY}T12:00`, 11)).visits).toHaveLength(2);
    expect(withVisit(loaded, visit(3, `${addDays(DAY, 1)}T11:00`, `${addDays(DAY, 1)}T12:00`, 11)).visits).toHaveLength(1);
  });

  it('cartões da coluna por início, com as faixas', () => {
    const cards = laidOut([visit(2, `${DAY}T09:30`, `${DAY}T10:30`, 11), visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11)]);
    expect(cards.map((c) => [c.visit.id, c.lane, c.lanes])).toEqual([
      [1, 0, 2],
      [2, 1, 2],
    ]);
  });
});

describe('montagem da grade', () => {
  const loaded = (view: 'semana' | undefined): ScheduleLoaded => ({
    query: scheduleQueryOf(DAY, view, 1, undefined, undefined),
    refs: { units: UNITS, users: USERS, categories: CATEGORIES },
    visits: [
      visit(1, `${DAY}T09:00`, `${DAY}T10:00`, 11),
      visit(2, `${DAY}T11:00`, `${DAY}T11:30`, 10),
      visit(3, `${DAY}T12:00`, `${addDays(DAY, 2)}T12:00`, 10, { category: 'hospedagem' }),
      visit(4, `${DAY}T15:00`, `${DAY}T16:00`, 11, { status: 'cancelado' }),
    ],
    reminders: [visit(5, `${DAY}T08:00`, `${DAY}T09:00`, 11), visit(6, `${DAY}T07:00`, `${DAY}T08:00`, 11, { status: 'confirmado' })],
  });

  it('dia: uma coluna por profissional, hospedagem à parte, cancelados só contados', () => {
    const board = boardOf(loaded(undefined), undefined, DAY, undefined);
    expect(board.columns.map((c) => [c.identity, c.title, c.visits.map((v) => v.id)])).toEqual([
      ['p10', 'Carla', [2]],
      ['p11', 'Davi', [1]],
    ]);
    expect(board.lodging.map((v) => v.id)).toEqual([3]);
    expect([board.total, board.cancelled]).toEqual([3, 1]);
    expect(board.reminders.map((v) => v.id)).toEqual([5]);
  });

  it('semana: sete dias, hoje marcado e os hóspedes no subtítulo', () => {
    const board = boardOf(loaded('semana'), 'semana', DAY, undefined);
    expect(board.columns).toHaveLength(7);
    const today = board.columns.find((c) => c.today)!;
    expect(today.identity).toBe(`d${DAY}`);
    expect(today.subtitle).toBe('1 na hospedagem');
    expect(today.visits.map((v) => v.id)).toEqual([1, 2]);
    expect(board.lodging).toEqual([]);
  });
});
