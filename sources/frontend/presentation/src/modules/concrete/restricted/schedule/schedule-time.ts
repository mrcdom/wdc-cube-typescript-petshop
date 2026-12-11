/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Schedule vocabulary: dates without a time zone (day arithmetic in UTC, like the API), display labels,
 * statuses and the allowed transitions, and the distribution of the cards in lanes. All pure, tested
 * without a browser; the schedule screens and the dialogs read from here (rule 13).
 */
import { I18n, t } from '../../../../i18n/i18n';
import { localIsoDate, type VisitStatus } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';

const DAY = 86_400_000;

/** Schedule granularity, in minutes (dropping a card snaps to it). */
export const SLOT_MINUTES = 15;

/** Days since 1970-01-01 of an ISO date. */
export function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);
}

/** ISO date of a number of days since 1970-01-01. */
export function isoOfDay(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/** Adds days to an ISO date. */
export function addDays(iso: string, days: number): string {
  return isoOfDay(dayNumber(iso) + days);
}

/** Weekday (0 = Sunday). */
export function weekday(iso: string): number {
  return (dayNumber(iso) + 4) % 7;
}

/** Monday of the date's week (the schedule week goes from Monday to Sunday). */
export function weekStart(iso: string): string {
  return addDays(iso, -((weekday(iso) + 6) % 7));
}

/** The 7 days of the date's week, from Monday to Sunday. */
export function weekDays(iso: string): string[] {
  const first = weekStart(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** Minutes since midnight of `HH:MM` or of an ISO date and time. */
export function minutesOf(time: string): number {
  const match = /(\d{2}):(\d{2})$/.exec(time.length > 5 ? time.slice(11, 16) : time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

/** `HH:MM` from minutes since midnight. */
export function timeOf(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** ISO date and time from a date and minutes since midnight. */
export function dateTimeAt(date: string, minutes: number): string {
  return `${date}T${timeOf(minutes)}`;
}

/** Snaps the minutes to the schedule granularity (to the nearest snap). */
export function snapMinutes(minutes: number, step = SLOT_MINUTES): number {
  return Math.round(minutes / step) * step;
}

/** Local date (ISO) of an instant; without it, today by the application clock. */
export function localDate(date: Date = Clock.INSTANCE.now()): string {
  return localIsoDate(date);
}

/** ISO date of a widgets `Date` (local date). */
export function isoOfLocal(date: Date): string {
  return localDate(date);
}

/** Local `Date` (midnight) of an ISO date, for the date widgets. */
export function localOfIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** Name of the date's month, in the current language ("dezembro"). */
const monthName = (iso: string) => I18n.INSTANCE.date(iso, { month: 'long' });

const parts = (iso: string) => iso.slice(0, 10).split('-').map(Number) as [number, number, number];

/** "sexta-feira, 4 de dezembro de 2026". */
export function longDateLabel(iso: string): string {
  return I18n.INSTANCE.date(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** "30 de novembro a 6 de dezembro de 2026" (the date's week). */
export function weekLabel(iso: string): string {
  const first = weekStart(iso);
  const last = addDays(first, 6);
  const [y1, m1, d1] = parts(first);
  const [y2, m2, d2] = parts(last);
  const month1 = monthName(first);
  const month2 = monthName(last);
  if (y1 !== y2) return t('schedule.week.other', { d1, month1, year1: String(y1), d2, month2, year2: String(y2) });
  if (m1 !== m2) return t('schedule.week.sameYear', { d1, month1, d2, month2, year: String(y2) });
  return t('schedule.week.sameMonth', { d1, d2, month: month2, year: String(y2) });
}

/** "Sex 04/12" (week column header). */
export function shortDayLabel(iso: string): string {
  const name = I18n.INSTANCE.date(iso, { weekday: 'short' }).replace('.', '');
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${I18n.INSTANCE.date(iso, { day: '2-digit', month: '2-digit' })}`;
}

/** "09:00 – 10:30" of an ISO range. */
export function rangeLabel(start: string, end: string): string {
  return `${start.slice(11, 16)} – ${end.slice(11, 16)}`;
}

/** "1h 30min", "45 min", "2h". */
export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

/** Name of each status, for display. */
export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  get scheduled() {
    return t('schedule.status.scheduled');
  },
  get confirmed() {
    return t('schedule.status.confirmed');
  },
  get in_progress() {
    return t('schedule.status.in_progress');
  },
  get ready() {
    return t('schedule.status.ready');
  },
  get picked_up() {
    return t('schedule.status.picked_up');
  },
  get cancelled() {
    return t('schedule.status.cancelled');
  },
};

/** Next statuses accepted from each one (the same machine as the API's). */
export const NEXT_STATUS: Record<VisitStatus, readonly VisitStatus[]> = {
  scheduled: ['confirmed', 'in_progress', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['ready'],
  ready: ['picked_up'],
  picked_up: [],
  cancelled: [],
};

/** The verb that leads to each status (menu and buttons). */
export const STATUS_ACTION_LABELS: Record<VisitStatus, string> = {
  get scheduled() {
    return t('schedule.action.scheduled');
  },
  get confirmed() {
    return t('schedule.action.confirmed');
  },
  get in_progress() {
    return t('schedule.action.in_progress');
  },
  get ready() {
    return t('schedule.action.ready');
  },
  get picked_up() {
    return t('schedule.action.picked_up');
  },
  get cancelled() {
    return t('schedule.action.cancelled');
  },
};

/** Only scheduled and confirmed ones can be moved in the schedule. */
export function isMovable(status: VisitStatus): boolean {
  return status === 'scheduled' || status === 'confirmed';
}

/** A range to distribute in lanes. */
export interface LaneItem {
  /** Start, in minutes (any common origin). */
  start: number;
  /** End, in minutes. */
  end: number;
}

/** Lane of each item and how many lanes its group of overlapping items has. */
export interface LanePlace {
  /** Lane (from 0). */
  lane: number;
  /** Lanes of the group of items that overlap this one (directly or indirectly). */
  lanes: number;
}

/**
 * Distributes ranges into side-by-side lanes, like calendars do: each item goes to the first free lane;
 * a group of items chained by overlap splits the width by the number of lanes it used.
 * Returns the place of each item in the given order.
 */
export function assignLanes(items: readonly LaneItem[]): LanePlace[] {
  const order = items.map((item, index) => ({ item, index })).sort((a, b) => a.item.start - b.item.start || b.item.end - a.item.end);
  const places: LanePlace[] = items.map(() => ({ lane: 0, lanes: 1 }));
  let group: number[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const close = () => {
    for (const index of group) places[index]!.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const { item, index } of order) {
    if (item.start >= groupEnd) {
      close();
      groupEnd = item.end;
    } else {
      groupEnd = Math.max(groupEnd, item.end);
    }
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane < 0) lane = laneEnds.push(item.end) - 1;
    else laneEnds[lane] = item.end;
    places[index]!.lane = lane;
    group.push(index);
  }
  close();
  return places;
}

/** Team that serves each service category (the same rule as the API's: one booking, one team). */
export const SERVICE_TEAMS: Record<string, 'groomer' | 'veterinarian' | 'receptionist'> = {
  bath: 'groomer',
  grooming: 'groomer',
  bath_grooming: 'groomer',
  beauty_care: 'groomer',
  consultation: 'veterinarian',
  vaccination: 'veterinarian',
  boarding: 'receptionist',
};

/** Name of each team, for display. */
export const TEAM_LABELS: Record<string, string> = {
  get groomer() {
    return t('schedule.team.groomer');
  },
  get veterinarian() {
    return t('schedule.team.veterinarian');
  },
  get receptionist() {
    return t('schedule.team.receptionist');
  },
};
