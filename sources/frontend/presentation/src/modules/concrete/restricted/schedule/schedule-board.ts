/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cálculos da grade da agenda, sem estado e sem API: a consulta e a sua assinatura, o horário de
 * funcionamento, as colunas de profissionais, as opções dos filtros e as mudanças nos dados em mãos
 * (remarcar, trocar um atendimento). O presenter decide quando chamar e escreve o resultado no scope.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { profileLabel, type Profile, type Unit, type User } from '../../../../domain/index';
import type { ScheduleQuery, ServiceCategory, VisitRow } from './schedule-query';
import { SCHEDULE_KINDS, type ScheduleKind, type ScheduleViewMode } from './schedule.key';
import type { ScheduleOption } from './schedule.scope';
import { dateTimeAt, minutesOf, snapMinutes, weekday, weekDays } from './schedule-time';

/** Perfis que agendam e remarcam (a API recusa os demais). */
export const BOOKERS: readonly Profile[] = ['manager', 'receptionist', 'veterinarian'];
/** Perfis que aparecem como colunas da agenda. */
export const STAFF: readonly Profile[] = ['veterinarian', 'groomer'];

/** Os dias que a visão mostra a partir da data. */
export function daysOf(date: string, view: ScheduleViewMode | undefined): string[] {
  return view === 'semana' ? weekDays(date) : [date];
}

/** A consulta à agenda para o que a tela mostra. */
export function scheduleQueryOf(
  date: string,
  view: ScheduleViewMode | undefined,
  unitId: number,
  professionalId: number | undefined,
  kind: string | undefined,
): ScheduleQuery {
  const days = daysOf(date, view);
  return { unitId, from: days[0]!, to: days[days.length - 1]!, professionalId, kind };
}

/** O que identifica a carga: a consulta e o dia de hoje (os lembretes são de hoje e amanhã). */
export function loadSignatureOf(query: ScheduleQuery, today: string): string {
  return `${[query.unitId, query.from, query.to, query.professionalId ?? '', query.kind ?? ''].join('|')}|${today}`;
}

/** Assinatura de uma lista de opções (refeita só quando muda). */
export function optionsSignatureOf(options: readonly ScheduleOption<unknown>[]): string {
  return options.map((o) => `${String(o.value)}=${o.label}`).join('|');
}

/** Fim em minutos desde a meia-noite do dia do início (hospedagem que vira o dia fica no dia). */
export function endMinuteOf(visit: Pick<VisitRow, 'start' | 'end'>): number {
  const end = minutesOf(visit.end);
  return visit.end.slice(0, 10) === visit.start.slice(0, 10) ? end : 24 * 60;
}

/** Horário de funcionamento do dia, em minutos, ou `undefined` (fechado). */
export function hoursOf(unit: Unit | undefined, day: string): [number, number] | undefined {
  if (!unit || unit.holidays.includes(day)) return undefined;
  const hours = unit.hours[weekday(day)];
  return hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : undefined;
}

/** A grade vai do menor início ao maior fim de funcionamento dos dias mostrados (8h–18h se todos fechados). */
export function gridRangeOf(unit: Unit | undefined, days: readonly string[]): { dayStart: number; dayEnd: number } {
  const open = days.map((day) => hoursOf(unit, day)).filter((h): h is [number, number] => !!h);
  return {
    dayStart: open.length ? Math.min(...open.map((h) => h[0])) : 8 * 60,
    dayEnd: open.length ? Math.max(...open.map((h) => h[1])) : 18 * 60,
  };
}

const PROFILE_ORDER: Record<Profile, number> = { veterinarian: 0, groomer: 1, receptionist: 2, manager: 3, cashier: 4 };

/** Veterinários antes de banho e tosa; no mesmo perfil, pelo nome. */
export function byProfileAndName(a: User, b: User): number {
  return PROFILE_ORDER[a.profile] - PROFILE_ORDER[b.profile] || I18n.INSTANCE.compare(a.name, b.name);
}

/** As colunas do dia: quem atende na unidade (e quem tem atendimento nela), ou o filtrado; banho e tosa só se vê. */
export function staffOf(users: readonly User[], query: ScheduleQuery, visits: readonly VisitRow[], me: User | undefined): User[] {
  if (me?.profile === 'groomer') return users.filter((u) => u.id === me.id);
  const busy = new Set(visits.map((v) => v.professionalId));
  return users
    .filter((u) =>
      query.professionalId !== undefined
        ? u.id === query.professionalId
        : busy.has(u.id) || (STAFF.includes(u.profile) && u.unitIds.length === 1 && u.unitIds[0] === query.unitId),
    )
    .sort(byProfileAndName);
}

/** Opções do filtro de profissional: "todos" e quem atende na unidade. */
export function professionalOptionsOf(users: readonly User[], unitId: number): ScheduleOption<number>[] {
  return [
    { value: undefined, label: t('schedule.allProfessionals') },
    ...users
      .filter((u) => STAFF.includes(u.profile) && u.unitIds.includes(unitId))
      .sort(byProfileAndName)
      .map((u) => ({ value: u.id, label: `${u.name} · ${profileLabel(u.profile)}` })),
  ];
}

/** Opções do filtro de tipo: "todos" e as categorias que a agenda conhece. */
export function kindOptionsOf(categories: readonly ServiceCategory[]): ScheduleOption<ScheduleKind>[] {
  return [
    { value: undefined, label: t('schedule.allKinds') },
    ...categories
      .filter((c): c is ServiceCategory & { id: ScheduleKind } => (SCHEDULE_KINDS as readonly string[]).includes(c.id))
      .map((c) => ({ value: c.id, label: c.name, color: c.color })),
  ];
}

/**
 * O atendimento remarcado para o dia, minuto (encaixado e dentro do dia) e profissional pedidos, ou
 * `undefined` se não sai do lugar.
 */
export function movedVisitOf(visit: VisitRow, day: string, minute: number, professionalId: number | undefined, users: readonly User[]): VisitRow | undefined {
  const duration = endMinuteOf(visit) - minutesOf(visit.start);
  const startMinute = Math.max(0, Math.min(snapMinutes(minute), 24 * 60 - duration));
  const start = dateTimeAt(day, startMinute);
  const target = professionalId ?? visit.professionalId;
  if (start === visit.start && target === visit.professionalId) return undefined;
  const person = users.find((u) => u.id === target);
  return { ...visit, start, end: dateTimeAt(day, startMinute + duration), professionalId: target, professionalName: person?.name ?? visit.professionalName };
}

/** Os atendimentos e lembretes com um atendimento trocado (ou acrescentado, se cai no intervalo consultado). */
export function withVisit<T extends { query: ScheduleQuery; visits: VisitRow[]; reminders: VisitRow[] }>(loaded: T, visit: VisitRow): T {
  const swap = (list: VisitRow[]) => list.map((v) => (v.id === visit.id ? visit : v));
  const day = visit.start.slice(0, 10);
  const inRange = day >= loaded.query.from && day <= loaded.query.to;
  const visits = loaded.visits.some((v) => v.id === visit.id) ? swap(loaded.visits) : inRange ? [...loaded.visits, visit] : loaded.visits;
  return { ...loaded, visits, reminders: swap(loaded.reminders) };
}
