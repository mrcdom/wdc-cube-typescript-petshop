/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The assembly of the grid with the data at hand, as a value: the hour range, the totals, the columns
 * (one day per column in the week; one professional per column in the day) with their visits, the boarding
 * strip and the reminders. Pure: the presenter reconciles each column and card with the scope's (rule 16).
 */
import { t } from '../../../../i18n/i18n';
import { profileLabel, type User } from '../../../../domain/index';
import type { VisitRow } from './schedule-query';
import type { ScheduleViewMode } from './schedule.key';
import { shortDayLabel } from './schedule-time';
import { daysOf, gridRangeOf, hoursOf, staffOf } from './schedule-board';
import type { ScheduleLoaded } from './schedule-data';

/** A grid column, before becoming a scope. */
export interface ColumnLayout {
  /** `d<day>` in the week, `p<id>` in the day: the identity that reconciles the column. */
  identity: string;
  title: string;
  subtitle: string;
  today: boolean;
  closed: boolean;
  day: string;
  professionalId: number | undefined;
  /** The column's timed visits (unordered; the cards sort them). */
  visits: VisitRow[];
}

/** A grade inteira. */
export interface BoardLayout {
  dayStart: number;
  dayEnd: number;
  total: number;
  cancelled: number;
  columns: ColumnLayout[];
  /** Boarding of the day, by start (empty in the week: there it becomes a count in the subtitle). */
  lodging: VisitRow[];
  /** Reminders still scheduled, by start. */
  reminders: VisitRow[];
}

const byStart = (a: VisitRow, b: VisitRow) => a.start.localeCompare(b.start);

/** Assembles the view's grid with the data at hand; `me` decides the groomer columns. */
export function boardOf(loaded: ScheduleLoaded, view: ScheduleViewMode | undefined, today: string, me: User | undefined): BoardLayout {
  const { query, refs, visits } = loaded;
  const unit = refs.units.find((u) => u.id === query.unitId);
  const days = daysOf(query.from, view);
  const shown = visits.filter((v) => v.status !== 'cancelled');
  // boarding takes the whole day: it goes in a strip of its own, outside the time grid
  const timed = shown.filter((v) => v.category !== 'boarding');
  const lodging = shown.filter((v) => v.category === 'boarding');

  const columns: ColumnLayout[] = [];
  if (view === 'week') {
    for (const day of days) {
      const closed = !hoursOf(unit, day);
      const guests = lodging.filter((v) => v.start.startsWith(day)).length;
      columns.push({
        identity: `d${day}`,
        title: shortDayLabel(day),
        subtitle: closed ? t('schedule.closed') : guests ? t('schedule.guests', { count: guests }) : '',
        today: day === today,
        closed,
        day,
        professionalId: undefined,
        visits: timed.filter((v) => v.start.startsWith(day)),
      });
    }
  } else {
    const day = days[0]!;
    const closed = !hoursOf(unit, day);
    for (const person of staffOf(refs.users, query, timed, me)) {
      columns.push({
        identity: `p${person.id}`,
        title: person.name,
        subtitle: profileLabel(person.profile),
        today: false,
        closed,
        day,
        professionalId: person.id,
        visits: timed.filter((v) => v.professionalId === person.id),
      });
    }
  }
  return {
    ...gridRangeOf(unit, days),
    total: shown.length,
    cancelled: visits.length - shown.length,
    columns,
    lodging: view === 'week' ? [] : lodging.sort(byStart),
    reminders: loaded.reminders.filter((v) => v.status === 'scheduled').sort(byStart),
  };
}
