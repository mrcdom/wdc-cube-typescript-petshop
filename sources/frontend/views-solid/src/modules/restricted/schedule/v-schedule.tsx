/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Agenda: navegação de datas, Dia/Semana, filtros, minicalendário, legendas, faixa de hospedagem, colunas
 * (profissionais no dia, dias na semana) com os cartões posicionados pelo horário; arrastar um cartão para
 * outra coluna ou horário remarca (`pragmatic-drag-and-drop`; a apresentação decide e, se o servidor recusar, devolve). Diálogos do
 * novo agendamento (assistente em 5 passos) e do atendimento.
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

/** Registra as views da agenda. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ScheduleScope, ScheduleView);
  rv(ScheduleNewScope, ScheduleNewView);
  rv(ScheduleVisitScope, ScheduleVisitView);
  DIALOG_SIZES.set(ScheduleNewScope, 'lg');
}
