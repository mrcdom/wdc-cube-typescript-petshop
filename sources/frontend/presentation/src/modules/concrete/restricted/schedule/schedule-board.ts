/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Calculations of the schedule grid, with no state and no API: the query and its signature, the business
 * hours, the professional columns, the filter options and the changes to the data at hand
 * (rescheduling, replacing a visit). The presenter decides when to call and writes the result to the scope.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { profileLabel, type Profile, type Unit, type User } from '../../../../domain/index';
import type { ScheduleQuery, ServiceCategory, VisitRow } from './schedule-query';
import { SCHEDULE_KINDS, type ScheduleKind, type ScheduleViewMode } from './schedule.key';
import type { ScheduleOption } from './schedule.scope';
import { dateTimeAt, minutesOf, snapMinutes, weekday, weekDays } from './schedule-time';

/** Profiles that book and reschedule (the API refuses the others). */
export const BOOKERS: readonly Profile[] = ['manager', 'receptionist', 'veterinarian'];
/** Profiles that show up as schedule columns. */
export const STAFF: readonly Profile[] = ['veterinarian', 'groomer'];

/** The days the view shows from the date. */
export function daysOf(date: string, view: ScheduleViewMode | undefined): string[] {
  return view === 'week' ? weekDays(date) : [date];
}

/** The schedule query for what the screen shows. */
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

/** What identifies the load: the query and today (the reminders are for today and tomorrow). */
export function loadSignatureOf(query: ScheduleQuery, today: string): string {
  return `${[query.unitId, query.from, query.to, query.professionalId ?? '', query.kind ?? ''].join('|')}|${today}`;
}

/** Signature of a list of options (redone only when it changes). */
export function optionsSignatureOf(options: readonly ScheduleOption<unknown>[]): string {
  return options.map((o) => `${String(o.value)}=${o.label}`).join('|');
}

/** End in minutes since midnight of the start day (boarding that crosses the day stays in the day). */
export function endMinuteOf(visit: Pick<VisitRow, 'start' | 'end'>): number {
  const end = minutesOf(visit.end);
  return visit.end.slice(0, 10) === visit.start.slice(0, 10) ? end : 24 * 60;
}

/** Business hours of the day, in minutes, or `undefined` (closed). */
export function hoursOf(unit: Unit | undefined, day: string): [number, number] | undefined {
  if (!unit || unit.holidays.includes(day)) return undefined;
  const hours = unit.hours[weekday(day)];
  return hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : undefined;
}

/** The grid goes from the smallest start to the largest end of business hours of the days shown (8h–18h if all closed). */
export function gridRangeOf(unit: Unit | undefined, days: readonly string[]): { dayStart: number; dayEnd: number } {
  const open = days.map((day) => hoursOf(unit, day)).filter((h): h is [number, number] => !!h);
  return {
    dayStart: open.length ? Math.min(...open.map((h) => h[0])) : 8 * 60,
    dayEnd: open.length ? Math.max(...open.map((h) => h[1])) : 18 * 60,
  };
}

const PROFILE_ORDER: Record<Profile, number> = { veterinarian: 0, groomer: 1, receptionist: 2, manager: 3, cashier: 4 };

/** Veterinarians before groomers; within the same profile, by name. */
export function byProfileAndName(a: User, b: User): number {
  return PROFILE_ORDER[a.profile] - PROFILE_ORDER[b.profile] || I18n.INSTANCE.compare(a.name, b.name);
}

/** The day's columns: whoever works in the unit (and whoever has a visit there), or the filtered one; a groomer sees only themselves. */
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

/** Options of the professional filter: "all" and whoever works in the unit. */
export function professionalOptionsOf(users: readonly User[], unitId: number): ScheduleOption<number>[] {
  return [
    { value: undefined, label: t('schedule.allProfessionals') },
    ...users
      .filter((u) => STAFF.includes(u.profile) && u.unitIds.includes(unitId))
      .sort(byProfileAndName)
      .map((u) => ({ value: u.id, label: `${u.name} · ${profileLabel(u.profile)}` })),
  ];
}

/** Options of the kind filter: "all" and the categories the schedule knows. */
export function kindOptionsOf(categories: readonly ServiceCategory[]): ScheduleOption<ScheduleKind>[] {
  return [
    { value: undefined, label: t('schedule.allKinds') },
    ...categories
      .filter((c): c is ServiceCategory & { id: ScheduleKind } => (SCHEDULE_KINDS as readonly string[]).includes(c.id))
      .map((c) => ({ value: c.id, label: c.name, color: c.color })),
  ];
}

/**
 * The visit rescheduled to the requested day, minute (snapped and within the day) and professional, or
 * `undefined` if it does not move.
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

/** The visits and reminders with a visit replaced (or added, if it falls within the queried range). */
export function withVisit<T extends { query: ScheduleQuery; visits: VisitRow[]; reminders: VisitRow[] }>(loaded: T, visit: VisitRow): T {
  const swap = (list: VisitRow[]) => list.map((v) => (v.id === visit.id ? visit : v));
  const day = visit.start.slice(0, 10);
  const inRange = day >= loaded.query.from && day <= loaded.query.to;
  const visits = loaded.visits.some((v) => v.id === visit.id) ? swap(loaded.visits) : inRange ? [...loaded.visits, visit] : loaded.visits;
  return { ...loaded, visits, reminders: swap(loaded.reminders) };
}
