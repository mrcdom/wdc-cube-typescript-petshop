/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/agenda/atendimento` (Atendimento): o atendimento, a linha do tempo, as próximas
 * situações e as observações.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, type VisitStatus } from '../../../../../domain/index';
import type { StatusStep } from '../schedule.scope';
import { durationLabel, longDateLabel, minutesOf, rangeLabel, VISIT_STATUS_LABELS } from '../schedule-time';

/** Máximo das observações (o mesmo da API). */
export const NOTES_MAX = 500;

/** Um evento da linha do tempo, pronto para leitura. */
export interface TimelineItem {
  /** Situação a que o evento levou. */
  status: VisitStatus;
  statusLabel: string;
  /** "04/12 09:12". */
  when: string;
  /** Quem registrou. */
  who: string;
  note: string;
}

/** Diálogo atendimento (`/loja/agenda/atendimento`). */
@Observable
export class ScheduleVisitScope extends Scope {
  @observe() title = t('schedule.visit.title');
  @observe() loading = false;
  /** Falha da carga (o atendimento não existe, sem rede). */
  @observe({ kept: true }) failure = '';
  /** Atendimento (do endereço). */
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
  /** Valor em centavos. */
  @observe() price = 0;
  @observe() photoUrl = '';
  /** Observações gravadas, e o rascunho (espelho da digitação). */
  @observe() notes = '';
  @observe() notesDraft = '';
  @observe() timeline: TimelineItem[] = [];
  @observe() steps: StatusStep[] = [];
  /** Quem vê pode mudar a situação e as observações. */
  @observe() canEdit = false;
  @observe() saving = false;

  /** Fecha o diálogo (volta ao place de cima). */
  onClose = Scope.ASYNC_ACTION;
  onAdvance = Scope.ASYNC_ACTION_ONE<VisitStatus>();
  onSaveNotes = Scope.ASYNC_ACTION;
  /** Espelho da digitação (sem guarda, fora do diário). */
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
