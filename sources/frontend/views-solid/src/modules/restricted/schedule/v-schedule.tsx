/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Agenda: navegação de datas, Dia/Semana, filtros, minicalendário, legendas, faixa de hospedagem, colunas
 * (profissionais no dia, dias na semana) com os cartões posicionados pelo horário; arrastar um cartão para
 * outra coluna ou horário remarca (`pragmatic-drag-and-drop`; a apresentação decide e, se o servidor recusar, devolve). Diálogos do
 * novo agendamento (assistente em 5 passos) e do atendimento.
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import {
  SCHEDULE_VIEWS,
  ScheduleColumnScope,
  ScheduleNewScope,
  ScheduleScope,
  ScheduleVisitScope,
  VISIT_STATUS_LABELS,
  VisitCardScope,
  weekDays,
} from 'petshop-frontend-presentation/schedule';
import { t } from 'petshop-frontend-presentation/i18n';
import { DIALOG_SIZES } from '../../v-root';
import { Autocomplete, Button, Checkbox, DateField, Icon, MenuButton, MiniCalendar, Segmented, Select, TextField } from '../../../components/ui';
import { useAutoScroll, useDraggableVisit, useDropColumn } from './dnd';
import './schedule.css';

/** Altura de um minuto na grade, em px (15 min = 18 px). */
const PX_PER_MIN = 1.2;

const STATUS_ORDER = ['agendado', 'confirmado', 'em_atendimento', 'pronto', 'entregue', 'cancelado'] as const;
const viewLabel = (view: string) => (view === 'semana' ? t('schedule.bar.weekView') : t('schedule.bar.day'));

/** Data local de um `Date` (`aaaa-mm-dd`). */
function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// :: Tela

/** A agenda. */
export function ScheduleView(props: ViewProps<ScheduleScope>): Element {
  const s = props.scope;
  const hours = () => {
    const list: number[] = [];
    for (let m = Math.ceil(s.dayStart / 60) * 60; m < s.dayEnd; m += 60) list.push(m);
    return list;
  };
  const height = () => (s.dayEnd - s.dayStart) * PX_PER_MIN;
  const week = () => (s.view === 'semana' && s.shownDate ? weekDays(s.shownDate) : []);
  const autoScroll = useAutoScroll();
  return (
    <div class="schedule">
      <header class="schedule-bar">
        <div class="row">
          <Button size="sm" icon="chevron-left" title={s.view === 'semana' ? t('schedule.bar.prevWeek') : t('schedule.bar.prevDay')} onClick={() => void s.onShift(-1)} />
          <Button size="sm" onClick={() => void s.onToday()}>
            {t('schedule.bar.today')}
          </Button>
          <Button size="sm" icon="chevron-right" title={s.view === 'semana' ? t('schedule.bar.nextWeek') : t('schedule.bar.nextDay')} onClick={() => void s.onShift(1)} />
          <div class="schedule-title">
            <h1 class="page-title">{s.dateLabel}</h1>
            <span class="page-subtitle">{s.summary}</span>
          </div>
        </div>
        <div class="spacer" />
        <Segmented
          ariaLabel={t('schedule.bar.viewLabel')}
          options={SCHEDULE_VIEWS.map((view) => ({ value: view, label: viewLabel(view) }))}
          value={s.view}
          onChange={(value) => void s.onPickView(value as typeof s.view)}
        />
        <Button onClick={() => void s.onToggleReminders()}>{s.remindersLabel}</Button>
        <Button icon="search" title={t('schedule.bar.refresh')} onClick={() => void s.onRefresh()}>
          {t('schedule.bar.refresh')}
        </Button>
        <Show when={s.canCreate}>
          <Button variant="primary" onClick={() => void s.onNew()}>
            {t('schedule.bar.newVisit')}
          </Button>
        </Show>
      </header>

      <div class="schedule-layout">
        <aside class="schedule-side">
          <MiniCalendar value={s.shownDate} today={s.today} highlight={(iso) => week().includes(iso)} onPick={(iso) => void s.onPickDate(iso)} />
          <Show when={s.canFilterProfessional}>
            <Select
              label={t('schedule.side.professional')}
              options={s.professionals.map((option, index) => ({ value: String(index), label: option.label }))}
              value={String(s.professionalIndex)}
              onChange={(value) => void s.onPickProfessional(Number(value))}
            />
          </Show>
          <Select
            label={t('schedule.side.kind')}
            options={s.kinds.map((option, index) => ({ value: String(index), label: option.label }))}
            value={String(s.kindIndex)}
            onChange={(value) => void s.onPickKind(Number(value))}
          />
          <div>
            <div class="field-label">{t('schedule.side.kinds')}</div>
            <ul class="legend">
              <For each={s.kinds.filter((kind) => kind.color)}>
                {(kind) => (
                  <li>
                    <i class="legend-swatch" style={{ background: kind.color }} />
                    {kind.label}
                  </li>
                )}
              </For>
            </ul>
          </div>
          <div>
            <div class="field-label">{t('schedule.side.statuses')}</div>
            <div class="legend-pills">
              <For each={STATUS_ORDER}>{(status) => <span class={['pill', `pill-${status}`]}>{VISIT_STATUS_LABELS[status]}</span>}</For>
            </div>
          </div>
        </aside>

        <div class="schedule-main">
          <Show when={s.view === 'dia' && s.lodging.length}>
            <div class="lodging" aria-label={t('schedule.lodging.aria')}>
              <span class="lodging-title">{t('schedule.lodging.title')}</span>
              <For each={s.lodging}>
                {(card) => (
                  <button type="button" class={['lodging-card', `status-${card.status}`]} style={{ '--card': card.color }} onClick={() => void card.onOpen()}>
                    <strong>{card.petName}</strong> · {card.customerName} <span class={['pill', `pill-${card.status}`]}>{card.statusLabel}</span>
                  </button>
                )}
              </For>
            </div>
          </Show>

          <Show
            when={!s.failure}
            fallback={
              <p class="form-error" role="alert">
                {s.failure}{' '}
                <Button size="sm" onClick={() => void s.onRefresh()}>
                  {t('schedule.retry')}
                </Button>
              </p>
            }
          >
            <div
              ref={autoScroll}
              class={['agenda', s.view === 'semana' && 'agenda-week', s.loading && 'agenda-loading']} style={{ '--cols': String(Math.max(1, s.columns.length)) }}>
              <div class="agenda-head">
                <div class="agenda-gutter" />
                <For each={s.columns}>
                  {(column) => (
                    <div class={['agenda-col-head', column.today && 'agenda-today', column.closed && 'agenda-closed']}>
                      <strong>{column.title}</strong>
                      <span>{column.closed ? t('schedule.closedTitle') : column.caption}</span>
                    </div>
                  )}
                </For>
              </div>
              <div class="agenda-body">
                <div class="agenda-gutter agenda-hours" style={{ height: `${height()}px` }}>
                  <For each={hours()}>
                    {(minute) => (
                      <span class="agenda-hour" style={{ top: `${(minute - s.dayStart) * PX_PER_MIN}px` }}>
                        {String(minute / 60).padStart(2, '0')}:00
                      </span>
                    )}
                  </For>
                </div>
                <For each={s.columns}>{(column) => <Column column={column} dayStart={s.dayStart} dayEnd={s.dayEnd} height={height()} hours={hours()} />}</For>
                <Show when={!s.columns.length && !s.loading}>
                  <div class="grid-empty">{t('schedule.noProfessionals')}</div>
                </Show>
              </div>
            </div>
          </Show>
        </div>

        <Show when={s.remindersOpen}>
          <aside class="reminders card" aria-label={t('schedule.reminders')}>
            <header class="card-header">
              <h2 class="card-title">{t('schedule.reminders')}</h2>
              <div class="spacer" />
              <button type="button" class="icon-btn" aria-label={t('schedule.remindersPanel.close')} onClick={() => void s.onToggleReminders()}>
                <Icon name="close" size={16} />
              </button>
            </header>
            <p class="muted reminders-note">{t('schedule.remindersPanel.note')}</p>
            <Show when={s.reminders.length} fallback={<p class="muted">{t('schedule.remindersPanel.empty')}</p>}>
              <ul class="reminders-list">
                <For each={s.reminders}>
                  {(card) => (
                    <li>
                      <button type="button" class="reminder" onClick={() => void card.onOpen()}>
                        <span class="reminder-when">{card.dayTimeLabel}</span>
                        <strong>{card.petName}</strong>
                        <span class="muted">
                          {card.customerName} · {card.servicesLabel}
                        </span>
                      </button>
                      <Show when={card.steps.some((step) => step.status === 'confirmado')}>
                        <Button size="sm" onClick={() => void card.onAdvance('confirmado')}>
                          {t('schedule.remindersPanel.confirm')}
                        </Button>
                      </Show>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </aside>
        </Show>
      </div>
    </div>
  );
}

/** Uma coluna: as linhas das horas, os cartões e o alvo de soltar. */
function Column(props: { column: ScheduleColumnScope; dayStart: number; dayEnd: number; height: number; hours: number[] }): Element {
  const c = props.column;
  const drop = useDropColumn(
    () => c.droppable,
    PX_PER_MIN,
    (visitId, minutesFromTop) => void c.onDropVisit(visitId, Math.round(props.dayStart + minutesFromTop)),
  );
  return (
    <div
      ref={drop.attach}
      class={['agenda-col', c.today && 'agenda-today', c.closed && 'agenda-closed', drop.over() && 'agenda-over']}
      style={{ height: `${props.height}px` }}
      role="list"
      aria-label={`${c.title}: ${c.caption}`}
    >
      <For each={props.hours}>{(minute) => <div class="agenda-line" style={{ top: `${(minute - props.dayStart) * PX_PER_MIN}px` }} />}</For>
      <For each={c.cards}>{(card) => <Card card={card} dayStart={props.dayStart} />}</For>
    </div>
  );
}

/** Um cartão de atendimento na grade. */
function Card(props: { card: VisitCardScope; dayStart: number }): Element {
  const v = props.card;
  const top = () => (v.startMinute - props.dayStart) * PX_PER_MIN;
  const height = () => Math.max(20, (v.endMinute - v.startMinute) * PX_PER_MIN - 2);
  const drag = useDraggableVisit(
    () => v.id,
    () => v.movable,
  );
  return (
    <div
      ref={drag.attach}
      role="listitem"
      class={[
        'visit',
        `status-${v.status}`,
        v.pending && 'visit-pending',
        v.movable && 'visit-movable',
        drag.dragging() && 'visit-dragging',
        height() < 44 && 'visit-short',
        height() >= 44 && height() < 76 && 'visit-compact',
        v.lanes >= 3 && 'visit-narrow',
      ]}
      style={{
        '--card': v.color,
        top: `${top()}px`,
        height: `${height()}px`,
        left: `calc(${(v.lane / v.lanes) * 100}% + 2px)`,
        width: `calc(${100 / v.lanes}% - 4px)`,
      }}
      title={`${v.timeLabel} · ${v.petName} (${v.customerName})\n${v.servicesLabel} · ${v.professionalName}\n${v.statusLabel} · ${v.priceLabel}${v.notes ? `\n${v.notes}` : ''}`}
    >
      <button type="button" class="visit-open" onClick={() => void v.onOpen()} aria-label={t('schedule.card.open', { pet: v.petName, time: v.timeLabel })}>
        <span class="visit-time">{v.startLabel}</span>
        <strong class="visit-pet">{v.petName}</strong>
        <span class="visit-services">{v.servicesLabel}</span>
        <span class={['pill', `pill-${v.status}`]}>{v.statusLabel}</span>
      </button>
      <Show when={v.steps.length}>
        <MenuButton
          class="visit-menu"
          label="⋯"
          ariaLabel={t('schedule.card.status', { pet: v.petName })}
          actions={v.steps.map((step) => ({ label: step.label, danger: step.status === 'cancelado', onSelect: () => void v.onAdvance(step.status) }))}
        />
      </Show>
    </div>
  );
}

// :: Novo agendamento

const STEP_KEYS = ['customer', 'pet', 'services', 'time', 'confirm'] as const;

/** Assistente do novo agendamento (diálogo). */
export function ScheduleNewView(props: ViewProps<ScheduleNewScope>): Element {
  const s = props.scope;
  const [tutorText, setTutorText] = createSignal('');
  const toggleService = (id: number, on: boolean) => {
    const next = on ? [...s.services, id] : s.services.filter((other) => other !== id);
    // na ordem da lista oferecida
    void s.onPickServices(s.serviceChoices.map((choice) => choice.id).filter((choiceId) => next.includes(choiceId)));
  };
  return (
    <div class="wizard">
      <nav class="wizard-steps" aria-label={t('schedule.new.stepsAria')}>
        <span class="field-label">{t('schedule.new.youAreAt')}</span>
        <ol>
          <For each={STEP_KEYS}>
            {(key, index) => {
              const n = () => index() + 1;
              return (
                <li>
                  <button
                    type="button"
                    class={['wizard-step', n() === s.step && 'wizard-step-on', n() < s.step && 'wizard-step-done']}
                    disabled={s.lockedSteps.includes(index())}
                    aria-current={n() === s.step ? 'step' : undefined}
                    onClick={() => void s.onStep(n())}
                  >
                    <span class="wizard-mark">{n() < s.step ? '✓' : n()}</span>
                    {t(`schedule.new.steps.${key}`)}
                  </button>
                </li>
              );
            }}
          </For>
        </ol>
      </nav>

      <div class="wizard-body stack">
        <Show when={s.error}>
          <p class="form-error" role="alert">
            {s.error}
          </p>
        </Show>

        <Show when={s.step === 1}>
          <h3 class="wizard-title">{t('schedule.new.whoCustomer')}</h3>
          <Autocomplete
            label={t('schedule.new.customer')}
            placeholder={t('schedule.new.customerPlaceholder')}
            text={tutorText()}
            onText={setTutorText}
            selectedId={s.customer}
            selectedLabel={s.customerLabel}
            find={(text) => s.findCustomers(text)}
            onPick={(id) => void s.onPickCustomer(id)}
            onClear={() => setTutorText('')}
          />
        </Show>

        <Show when={s.step === 2}>
          <h3 class="wizard-title">{t('schedule.new.whichPet')}</h3>
          <Show when={!s.loading} fallback={<p class="muted">{t('schedule.new.loadingPets')}</p>}>
            <Show when={s.pets.length} fallback={<p class="muted">{t('schedule.new.noPets')}</p>}>
              <div class="pet-choices" role="radiogroup" aria-label={t('schedule.new.pet')}>
                <For each={s.pets}>
                  {(pet) => (
                    <button type="button" role="radio" aria-checked={pet.id === s.pet ? 'true' : 'false'} class={['pet-choice', pet.id === s.pet && 'pet-choice-on']} onClick={() => void s.onPickPet(pet.id)}>
                      <img src={pet.photoUrl} alt="" />
                      <strong>{pet.title}</strong>
                      <span class="muted">{pet.detail}</span>
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </Show>
        </Show>

        <Show when={s.step === 3}>
          <h3 class="wizard-title">{t('schedule.new.whichServices')}</h3>
          <div class="service-choices">
            <For each={s.serviceChoices}>
              {(choice) => <Checkbox label={choice.label} checked={s.services.includes(choice.id)} onChange={(on) => toggleService(choice.id, on)} />}
            </For>
          </div>
          <Show when={s.servicesError}>
            <p class="form-error" role="alert">
              {s.servicesError}
            </p>
          </Show>
          <strong>{s.servicesSummary}</strong>
        </Show>

        <Show when={s.step === 4}>
          <h3 class="wizard-title">{t('schedule.new.when')}</h3>
          <div class="row slot-filters">
            <DateField label={t('schedule.new.date')} value={s.date} min={s.today} onChange={(date) => date && void s.onPickDate(isoOf(date))} />
            <Select
              label={t('schedule.new.professional')}
              options={s.professionalChoices.map((choice, index) => ({ value: String(index), label: choice.label }))}
              value={String(s.professionalFilter)}
              onChange={(value) => void s.onPickProfessional(Number(value))}
            />
            <TextField class="slot-from" label={t('schedule.new.from')} placeholder={t('schedule.new.fromPlaceholder')} value={s.fromTime} onInput={s.onSyncFromTime} />
          </div>
          <span class="muted">{s.dateLabel}</span>
          <Show when={s.slotsNote}>
            <p class="notice">{s.slotsNote}</p>
          </Show>
          <Show when={!s.slotsLoading} fallback={<p class="muted">{t('schedule.new.searchingSlots')}</p>}>
            <div class="slot-groups">
              <For each={s.slotGroups}>
                {(group) => (
                  <div class="slot-group">
                    <div class="field-label">{group.label}</div>
                    <div class="slots">
                      <For each={group.slots}>
                        {(slot) => (
                          <button
                            type="button"
                            class={['slot', slot.start === s.start && group.professionalId === s.professional && 'slot-on']}
                            onClick={() => void s.onPickSlot(group.professionalId, slot.start)}
                          >
                            {slot.label}
                          </button>
                        )}
                      </For>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </Show>

        <Show when={s.step === 5}>
          <h3 class="wizard-title">{t('schedule.new.review')}</h3>
          <dl class="summary-rows">
            <For each={s.summaryRows}>
              {([label, value]) => (
                <>
                  <dt>{label}</dt>
                  <dd>{value || '—'}</dd>
                </>
              )}
            </For>
          </dl>
          <TextField label={t('schedule.new.notes')} multiline value={s.notes} onInput={s.onSyncNotes} description={s.notesCounter} error={s.notesTooLong ? t('schedule.new.tooLong') : undefined} />
        </Show>

        <div class="form-actions wizard-actions">
          <Button onClick={() => void s.onClose()}>{t('schedule.new.cancel')}</Button>
          <div class="spacer" />
          <Show when={s.step > 1}>
            <Button icon="chevron-left" onClick={() => void s.onStep(s.step - 1)}>
              {t('schedule.new.back')}
            </Button>
          </Show>
          <Show
            when={s.step < STEP_KEYS.length}
            fallback={
              <Button variant="primary" disabled={!s.canConfirm} onClick={() => void s.onConfirm()}>
                {s.saving ? t('schedule.new.booking') : t('schedule.new.book')}
              </Button>
            }
          >
            <Button variant="primary" disabled={s.reachable <= s.step} onClick={() => void s.onStep(s.step + 1)}>
              {t('schedule.new.next')}
            </Button>
          </Show>
        </div>
      </div>
    </div>
  );
}

// :: Atendimento

/** Atendimento (diálogo). */
export function ScheduleVisitView(props: ViewProps<ScheduleVisitScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('schedule.retry')}
          </Button>
        </p>
      </Show>
      <Show when={s.ready} fallback={<p class="muted">{s.loading ? t('schedule.loading') : ''}</p>}>
        <div class="visit-head" style={{ '--card': s.color }}>
          <Show when={s.photoUrl}>
            <img class="visit-photo" src={s.photoUrl} alt="" />
          </Show>
          <div class="stack visit-head-text">
            <div class="row">
              <strong class="visit-head-pet">{s.petName}</strong>
              <span class={['pill', `pill-${s.status}`]}>{s.statusLabel}</span>
            </div>
            <span>{s.whenLabel}</span>
            <span class="muted">
              {s.servicesLabel} · {s.professionalName} · {t('schedule.visit.customer', { name: s.customerName })} · {s.priceLabel}
            </span>
          </div>
          <div class="spacer" />
          <Button size="sm" onClick={() => void s.onOpenPet()}>
            {t('schedule.visit.petRecord')}
          </Button>
        </div>

        <Show when={s.canEdit && s.steps.length}>
          <div class="row visit-steps">
            <For each={s.steps}>
              {(step) => (
                <Button variant={step.status === 'cancelado' ? 'danger' : 'primary'} size="sm" disabled={s.saving} onClick={() => void s.onAdvance(step.status)}>
                  {step.label}
                </Button>
              )}
            </For>
          </div>
        </Show>

        <div>
          <div class="field-label">{t('schedule.visit.timeline')}</div>
          <ol class="timeline">
            <For each={s.timeline}>
              {(item) => (
                <li>
                  <span class={['pill', `pill-${item.status}`]}>{item.statusLabel}</span>
                  <span>{item.when}</span>
                  <span class="muted">{item.who}</span>
                  <Show when={item.note}>
                    <span class="timeline-note">{item.note}</span>
                  </Show>
                </li>
              )}
            </For>
          </ol>
        </div>

        <TextField
          label={t('schedule.visit.notes')}
          multiline
          readOnly={!s.canEdit}
          value={s.notesDraft}
          onInput={s.onSyncNotes}
          description={s.notesCounter}
          error={s.notesTooLong ? t('schedule.new.tooLong') : undefined}
        />
        <div class="form-actions">
          <Show when={s.canEdit}>
            <Button disabled={!s.notesChanged || s.notesTooLong || s.saving} onClick={() => void s.onSaveNotes()}>
              {t('schedule.visit.saveNotes')}
            </Button>
          </Show>
          <Button variant="primary" onClick={() => void s.onClose()}>
            {t('schedule.visit.close')}
          </Button>
        </div>
      </Show>
    </div>
  );
}

/** Registra as views da agenda. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ScheduleScope, ScheduleView);
  rv(ScheduleNewScope, ScheduleNewView);
  rv(ScheduleVisitScope, ScheduleVisitView);
  DIALOG_SIZES.set(ScheduleNewScope, 'lg');
}
