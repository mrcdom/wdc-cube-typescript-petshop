/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scopes de `/store/schedule`: a tela, as colunas (profissionais no dia, dias na semana) e os cartões
 * dos atendimentos.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, type VisitStatus } from '../../../../domain/index';
import type { ScheduleKind, ScheduleViewMode } from './schedule.key';
import { durationLabel, longDateLabel, rangeLabel, VISIT_STATUS_LABELS, weekLabel } from './schedule-time';

/** Uma opção de escolha (filtro, legenda). */
export interface ScheduleOption<T> {
  /** O valor (`undefined` = todos). */
  value: T | undefined;
  /** Texto. */
  label: string;
  /** Cor (legenda dos tipos). */
  color?: string;
}

/** Um item do menu de um cartão: a próxima situação possível. */
export interface StatusStep {
  /** A situação a que leva. */
  status: VisitStatus;
  /** O verbo ("Confirmar presença"). */
  label: string;
}

/** Cartão de um atendimento na agenda. */
@Observable
export class VisitCardScope extends Scope {
  /** Id do atendimento (também a `identity`). */
  @observe() id = 0;
  @observe() petName = '';
  @observe() customerName = '';
  @observe() professionalName = '';
  @observe() serviceNames: string[] = [];
  /** Início e fim, ISO. */
  @observe() start = '';
  @observe() end = '';
  /** Minutos desde a meia-noite do início e do fim (a geometria da view). */
  @observe() startMinute = 0;
  @observe() endMinute = 0;
  /** Faixa do cartão entre os sobrepostos da coluna, e quantas faixas há. */
  @observe() lane = 0;
  @observe() lanes = 1;
  @observe() status: VisitStatus = 'scheduled';
  /** Cor do tipo de serviço. */
  @observe() color = '#888888';
  /** Valor em centavos. */
  @observe() price = 0;
  @observe() notes = '';
  /** Endereço da foto do pet. */
  @observe() photoUrl = '';
  /** Pode ser arrastado (agendado ou confirmado, e quem vê pode remarcar). */
  @observe() movable = false;
  /** Remarcação enviada e ainda sem resposta (o cartão já está no lugar novo). */
  @observe() pending = false;
  /** As próximas situações, para o menu do cartão. */
  @observe() steps: StatusStep[] = [];

  /** Abre o atendimento (diálogo). */
  onOpen = Scope.ASYNC_ACTION;
  /** Avança a situação. */
  onAdvance = Scope.ASYNC_ACTION_ONE<VisitStatus>();

  /** "09:00". */
  get startLabel(): string {
    return this.start.slice(11, 16);
  }

  /** "04/12 09:00" (lembretes: hoje e amanhã juntos). */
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

  /** Id do arraste (o alvo aceita `^visita-`). */
  get dragId(): string {
    return `visita-${this.id}`;
  }
}

/** Uma coluna da agenda: um profissional (visão dia) ou um dia (visão semana). */
@Observable
export class ScheduleColumnScope extends Scope {
  @observe() title = '';
  @observe() subtitle = '';
  /** Coluna de hoje (realce). */
  @observe() today = false;
  /** A unidade está fechada neste dia. */
  @observe() closed = false;
  @observe() cards: VisitCardScope[] = [];
  /** Aceita cartões soltos. */
  @observe() droppable = true;
  /** O dia da coluna (ISO) e o profissional (visão dia; na semana, quem já atende fica). */
  @observe() day = '';
  @observe() professionalId?: number;

  /** O subtítulo, ou a contagem de atendimentos. */
  get caption(): string {
    if (this.subtitle) return this.subtitle;
    return t('schedule.visits', { count: this.cards.length });
  }

  /** Um cartão (pelo id) solto na coluna, no minuto do dia dado (a view converte a posição). */
  onDropVisit = Scope.ASYNC_ACTION_TWO<number, number>();
}

/** Tela agenda (`/store/schedule`). */
@Observable
export class ScheduleScope extends Scope {
  @observe() title = t('schedule.title');
  /** Data (do endereço; `undefined` = hoje). */
  @observe() date?: string;
  /** Visão (do endereço). */
  @observe() view: ScheduleViewMode = 'day';
  /** Profissional (do endereço). */
  @observe() professional?: number;
  /** Tipo (do endereço). */
  @observe() kind?: ScheduleKind;
  /** Hoje (data local), para o realce e o "Hoje". */
  @observe() today = '';

  @observe() loading = false;
  /** Carga que falhou (a tela mostra no lugar da grade). */
  @observe() failure = '';
  /** Início e fim da grade, em minutos desde a meia-noite (o horário da unidade). */
  @observe() dayStart = 8 * 60;
  @observe() dayEnd = 18 * 60;
  @observe() columns: ScheduleColumnScope[] = [];
  /** Hospedagens do dia (visão dia): o dia todo, fora da grade de horários. */
  @observe() lodging: VisitCardScope[] = [];
  /** Opções dos filtros. */
  @observe() professionals: ScheduleOption<number>[] = [];
  @observe() kinds: ScheduleOption<ScheduleKind>[] = [];
  /** Quem vê pode filtrar por profissional (banho e tosa só vê a própria agenda). */
  @observe() canFilterProfessional = true;
  /** Quem vê pode agendar. */
  @observe() canCreate = false;
  @observe() total = 0;
  @observe() cancelled = 0;
  /** Lembretes: atendimentos de hoje e amanhã ainda não confirmados. */
  @observe() reminders: VisitCardScope[] = [];
  /** A janela de lembretes está aberta (preferência da sessão da tela, fora do endereço). */
  @observe() remindersOpen = false;

  onPickDate = Scope.ASYNC_ACTION_STRING;
  /** Anda um dia (ou uma semana) para frente (+1) ou para trás (-1). */
  onShift = Scope.ASYNC_ACTION_NUMBER;
  onToday = Scope.ASYNC_ACTION;
  onPickView = Scope.ASYNC_ACTION_ONE<ScheduleViewMode>();
  /** Índice nas opções de profissional (0 = todos). */
  onPickProfessional = Scope.ASYNC_ACTION_NUMBER;
  /** Índice nas opções de tipo (0 = todos). */
  onPickKind = Scope.ASYNC_ACTION_NUMBER;
  onNew = Scope.ASYNC_ACTION;
  onRefresh = Scope.ASYNC_ACTION;
  onToggleReminders = Scope.ASYNC_ACTION;

  /** A data mostrada (a do endereço, ou hoje). */
  get shownDate(): string {
    return this.date ?? this.today;
  }

  /** "sexta-feira, 4 de dezembro de 2026", ou a semana. */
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
