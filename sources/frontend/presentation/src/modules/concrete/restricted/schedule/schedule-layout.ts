/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A montagem da grade com os dados em mãos, em forma de valor: a faixa de horas, os totais, as colunas
 * (um dia por coluna na semana; um profissional por coluna no dia) com os seus atendimentos, a faixa da
 * hospedagem e os lembretes. Puro: o presenter reconcilia cada coluna e cartão com os do scope (regra 16).
 */
import { t } from '../../../../i18n/i18n';
import { profileLabel, type User } from '../../../../domain/index';
import type { VisitRow } from './schedule-query';
import type { ScheduleViewMode } from './schedule.key';
import { shortDayLabel } from './schedule-time';
import { daysOf, gridRangeOf, hoursOf, staffOf } from './schedule-board';
import type { ScheduleLoaded } from './schedule-data';

/** Uma coluna da grade, antes de virar scope. */
export interface ColumnLayout {
  /** `d<dia>` na semana, `p<id>` no dia: a identidade que reconcilia a coluna. */
  identity: string;
  title: string;
  subtitle: string;
  today: boolean;
  closed: boolean;
  day: string;
  professionalId: number | undefined;
  /** Os atendimentos com hora da coluna (sem ordem; os cartões ordenam). */
  visits: VisitRow[];
}

/** A grade inteira. */
export interface BoardLayout {
  dayStart: number;
  dayEnd: number;
  total: number;
  cancelled: number;
  columns: ColumnLayout[];
  /** Hospedagem do dia, por início (vazia na semana: lá vira contagem no subtítulo). */
  lodging: VisitRow[];
  /** Lembretes ainda agendados, por início. */
  reminders: VisitRow[];
}

const byStart = (a: VisitRow, b: VisitRow) => a.start.localeCompare(b.start);

/** Monta a grade da visão com os dados em mãos; `me` decide as colunas de banho e tosa. */
export function boardOf(loaded: ScheduleLoaded, view: ScheduleViewMode | undefined, today: string, me: User | undefined): BoardLayout {
  const { query, refs, visits } = loaded;
  const unit = refs.units.find((u) => u.id === query.unitId);
  const days = daysOf(query.from, view);
  const shown = visits.filter((v) => v.status !== 'cancelado');
  // a hospedagem ocupa o dia todo: vai numa faixa própria, fora da grade de horários
  const timed = shown.filter((v) => v.category !== 'hospedagem');
  const lodging = shown.filter((v) => v.category === 'hospedagem');

  const columns: ColumnLayout[] = [];
  if (view === 'semana') {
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
    lodging: view === 'semana' ? [] : lodging.sort(byStart),
    reminders: loaded.reminders.filter((v) => v.status === 'agendado').sort(byStart),
  };
}
