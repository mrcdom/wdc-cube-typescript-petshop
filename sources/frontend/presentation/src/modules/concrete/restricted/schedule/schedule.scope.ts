/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes of `/store/schedule`: the screen, the columns (professionals in the day, days in the week) and the
 * visit cards.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, type VisitStatus } from '../../../../domain/index';
import type { ScheduleKind, ScheduleViewMode } from './schedule.key';
import { durationLabel, longDateLabel, rangeLabel, VISIT_STATUS_LABELS, weekLabel } from './schedule-time';

/** A choice option (filter, legend). */
export interface ScheduleOption<T> {
  /** The value (`undefined` = all). */
  value: T | undefined;
  /** Texto. */
  label: string;
  /** Color (kinds legend). */
  color?: string;
}

/** An item of a card's menu: the next possible status. */
export interface StatusStep {
  /** The status it leads to. */
  status: VisitStatus;
  /** The verb ("Confirmar presença"). */
  label: string;
}

/** Card of a visit in the schedule. */
@Observable
export class VisitCardScope extends Scope {
  /** Visit id (also the `identity`). */
  @observe() id = 0;
  @observe() petName = '';
  @observe() customerName = '';
  @observe() professionalName = '';
  @observe() serviceNames: string[] = [];
  /** Start and end, ISO. */
  @observe() start = '';
  @observe() end = '';
  /** Minutes since midnight of the start and of the end (the view's geometry). */
  @observe() startMinute = 0;
  @observe() endMinute = 0;
  /** The card's lane among the column's overlapping ones, and how many lanes there are. */
  @observe() lane = 0;
  @observe() lanes = 1;
  @observe() status: VisitStatus = 'scheduled';
  /** Color of the service kind. */
  @observe() color = '#888888';
  /** Amount in cents. */
  @observe() price = 0;
  @observe() notes = '';
  /** Address of the pet's photo. */
  @observe() photoUrl = '';
  /** Can be dragged (scheduled or confirmed, and whoever sees it can reschedule). */
  @observe() movable = false;
  /** Rescheduling sent and still without a response (the card is already in the new spot). */
  @observe() pending = false;
  /** The next statuses, for the card's menu. */
  @observe() steps: StatusStep[] = [];

  /** Opens the visit (dialog). */
  onOpen = Scope.ASYNC_ACTION;
  /** Advances the status. */
  onAdvance = Scope.ASYNC_ACTION_ONE<VisitStatus>();

  /** "09:00". */
  get startLabel(): string {
    return this.start.slice(11, 16);
  }

  /** "04/12 09:00" (reminders: today and tomorrow together). */
  get dayTimeLabel(): string {
    return `${this.start.slice(8, 10)}/${this.start.slice(5, 7)} ${this.startLabel}`;
  }

  /** "09:00 – 10:00". */
  get timeLabel(): string {
    return rangeLabel(this.start, this.end);
  }

  get statusLabel(): string {
    return VISIT_STATUS_LABELS[this.status];
  }

  get servicesLabel(): string {
    return this.serviceNames.join(' + ');
  }

  get priceLabel(): string {
    return formatMoney(this.price);
  }

  get durationLabel(): string {
    return durationLabel(this.endMinute - this.startMinute);
  }

  /** Drag id (the target accepts `^visit-`). */
  get dragId(): string {
    return `visit-${this.id}`;
  }
}

/** A schedule column: a professional (day view) or a day (week view). */
@Observable
export class ScheduleColumnScope extends Scope {
  @observe() title = '';
  @observe() subtitle = '';
  /** Today's column (highlight). */
  @observe() today = false;
  /** The unit is closed on this day. */
  @observe() closed = false;
  @observe() cards: VisitCardScope[] = [];
  /** Accepts dropped cards. */
  @observe() droppable = true;
  /** The column's day (ISO) and the professional (day view; in the week, whoever already serves stays). */
  @observe() day = '';
  @observe() professionalId?: number;

  /** The subtitle, or the visit count. */
  get caption(): string {
    if (this.subtitle) return this.subtitle;
    return t('schedule.visits', { count: this.cards.length });
  }

  /** A card (by id) dropped on the column, at the given minute of the day (the view converts the position). */
  onDropVisit = Scope.ASYNC_ACTION_TWO<number, number>();
}

/** Schedule screen (`/store/schedule`). */
@Observable
export class ScheduleScope extends Scope {
  @observe() title = t('schedule.title');
  /** Date (from the address; `undefined` = today). */
  @observe() date?: string;
  /** View (from the address). */
  @observe() view: ScheduleViewMode = 'day';
  /** Professional (from the address). */
  @observe() professional?: number;
  /** Kind (from the address). */
  @observe() kind?: ScheduleKind;
  /** Today (local date), for the highlight and the "Today". */
  @observe() today = '';

  @observe() loading = false;
  /** Load that failed (the screen shows it in place of the grid). */
  @observe() failure = '';
  /** Start and end of the grid, in minutes since midnight (the unit's hours). */
  @observe() dayStart = 8 * 60;
  @observe() dayEnd = 18 * 60;
  @observe() columns: ScheduleColumnScope[] = [];
  /** Boarding of the day (day view): the whole day, outside the time grid. */
  @observe() lodging: VisitCardScope[] = [];
  /** Filter options. */
  @observe() professionals: ScheduleOption<number>[] = [];
  @observe() kinds: ScheduleOption<ScheduleKind>[] = [];
  /** Whoever sees it can filter by professional (a groomer sees only their own schedule). */
  @observe() canFilterProfessional = true;
  /** Whoever sees it can book. */
  @observe() canCreate = false;
  @observe() total = 0;
  @observe() cancelled = 0;
  /** Reminders: visits of today and tomorrow not yet confirmed. */
  @observe() reminders: VisitCardScope[] = [];
  /** The reminders window is open (a preference of the screen's session, out of the address). */
  @observe() remindersOpen = false;

  onPickDate = Scope.ASYNC_ACTION_STRING;
  /** Steps one day (or one week) forward (+1) or back (-1). */
  onShift = Scope.ASYNC_ACTION_NUMBER;
  onToday = Scope.ASYNC_ACTION;
  onPickView = Scope.ASYNC_ACTION_ONE<ScheduleViewMode>();
  /** Index in the professional options (0 = all). */
  onPickProfessional = Scope.ASYNC_ACTION_NUMBER;
  /** Index in the kind options (0 = all). */
  onPickKind = Scope.ASYNC_ACTION_NUMBER;
  onNew = Scope.ASYNC_ACTION;
  onRefresh = Scope.ASYNC_ACTION;
  onToggleReminders = Scope.ASYNC_ACTION;

  /** The date shown (the address's, or today). */
  get shownDate(): string {
    return this.date ?? this.today;
  }

  /** "sexta-feira, 4 de dezembro de 2026", or the week. */
  get dateLabel(): string {
    const date = this.shownDate;
    if (!date) return '';
    return this.view === 'week' ? weekLabel(date) : longDateLabel(date);
  }

  get professionalIndex(): number {
    return Math.max(
      0,
      this.professionals.findIndex((option) => option.value === this.professional),
    );
  }

  get kindIndex(): number {
    return Math.max(
      0,
      this.kinds.findIndex((option) => option.value === this.kind),
    );
  }

  /** "18 atendimentos · 2 cancelados". */
  get summary(): string {
    if (this.loading && this.total === 0) return t('schedule.loading');
    const main = t('schedule.visits', { count: this.total });
    if (!this.cancelled) return main;
    return `${main} · ${t('schedule.cancelled', { count: this.cancelled })}`;
  }

  get remindersLabel(): string {
    return this.reminders.length ? t('schedule.remindersCount', { count: this.reminders.length }) : t('schedule.reminders');
  }
}
