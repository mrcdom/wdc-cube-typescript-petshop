/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Schedule: date navigation, Day/Week, filters, mini calendar, legends, boarding strip, columns
 * (professionals in the day, days in the week) with the cards positioned by time; dragging a card to
 * another column or time reschedules it (`pragmatic-drag-and-drop`; the presentation decides and, if the server refuses, puts it back). Dialogs for the
 * new booking (5-step wizard) and the visit.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { ScheduleNewScope, ScheduleScope, ScheduleVisitScope } from 'petshop-frontend-presentation/schedule';
import { DIALOG_SIZES } from '../../v-root';
import { ScheduleView } from './v-schedule/v-schedule';
import { ScheduleNewView } from './v-schedule/v-schedule-new';
import { ScheduleVisitView } from './v-schedule/v-schedule-visit';
import './v-schedule/v-schedule.css';
import './v-schedule/column.css';
import './v-schedule/card.css';
import './v-schedule/v-schedule-reminders.css';
import './v-schedule/v-schedule-new.css';
import './v-schedule/v-schedule-visit.css';
import './v-schedule/v-schedule-week.css';

export { ScheduleView } from './v-schedule/v-schedule';
export { ScheduleNewView } from './v-schedule/v-schedule-new';
export { ScheduleVisitView } from './v-schedule/v-schedule-visit';

/** Registers the schedule views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ScheduleScope, ScheduleView);
  rv(ScheduleNewScope, ScheduleNewView);
  rv(ScheduleVisitScope, ScheduleVisitView);
  DIALOG_SIZES.set(ScheduleNewScope, 'lg');
}
