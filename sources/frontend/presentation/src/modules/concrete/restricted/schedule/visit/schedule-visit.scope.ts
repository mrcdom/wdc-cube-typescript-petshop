/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/schedule/visit` (Visit): the visit, the timeline, the next
 * statuses and the notes.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, type VisitStatus } from '../../../../../domain/index';
import type { StatusStep } from '../schedule.scope';
import { durationLabel, longDateLabel, minutesOf, rangeLabel, VISIT_STATUS_LABELS } from '../schedule-time';

/** Maximum of the notes (the same as the API's). */
export const NOTES_MAX = 500;

/** A timeline event, ready for display. */
export interface TimelineItem {
  /** Status the event led to. */
  status: VisitStatus;
  statusLabel: string;
  /** "04/12 09:12". */
  when: string;
  /** Who recorded it. */
  who: string;
  note: string;
}

/** Visit dialog (`/store/schedule/visit`). */
@Observable
export class ScheduleVisitScope extends Scope {
  @observe() title = t('schedule.visit.title');
  @observe() loading = false;
  /** Load failure (the visit does not exist, no network). */
  @observe({ kept: true }) failure = '';
  /** Visit (from the address). */
  @observe() visit?: number;
  @observe() petId = 0;
  @observe() petName = '';
  @observe() customerName = '';
  @observe() professionalName = '';
  @observe() serviceNames: string[] = [];
  @observe() start = '';
  @observe() end = '';
  @observe() status: VisitStatus = 'scheduled';
  @observe() color = '#888888';
  /** Amount in cents. */
  @observe() price = 0;
  @observe() photoUrl = '';
  /** Saved notes, and the draft (mirror of the typing). */
  @observe() notes = '';
  @observe() notesDraft = '';
  @observe() timeline: TimelineItem[] = [];
  @observe() steps: StatusStep[] = [];
  /** Whoever sees it can change the status and the notes. */
  @observe() canEdit = false;
  @observe() saving = false;

  /** Closes the dialog (back to the place above). */
  onClose = Scope.ASYNC_ACTION;
  onAdvance = Scope.ASYNC_ACTION_ONE<VisitStatus>();
  onSaveNotes = Scope.ASYNC_ACTION;
  /** Mirror of the typing (no guard, outside the journal). */
  onSyncNotes = Scope.SYNC_ACTION_STRING;
  onOpenPet = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  get ready(): boolean {
    return this.start !== '';
  }

  get statusLabel(): string {
    return VISIT_STATUS_LABELS[this.status];
  }

  /** "sexta-feira, 4 de dezembro de 2026 · 09:00 – 10:00 (1h)". */
  get whenLabel(): string {
    if (!this.start) return '';
    return `${longDateLabel(this.start)} · ${rangeLabel(this.start, this.end)} (${durationLabel(minutesOf(this.end) - minutesOf(this.start))})`;
  }

  get servicesLabel(): string {
    return this.serviceNames.join(' + ');
  }

  get priceLabel(): string {
    return formatMoney(this.price);
  }

  get notesChanged(): boolean {
    return this.notesDraft.trim() !== this.notes.trim();
  }

  /** "12/500". */
  get notesCounter(): string {
    return `${this.notesDraft.length}/${NOTES_MAX}`;
  }

  get notesTooLong(): boolean {
    return this.notesDraft.length > NOTES_MAX;
  }
}
