/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { SCHEDULE_VIEWS, ScheduleScope, VISIT_STATUS_LABELS, weekDays } from 'petshop-frontend-presentation/schedule';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, Icon, MiniCalendar, Segmented, Select } from '../../../../components/ui';
import { useAutoScroll } from '../dnd';
import { Column } from './column';
import { PX_PER_MIN } from './helpers';

const STATUS_ORDER = ['scheduled', 'confirmed', 'in_progress', 'ready', 'picked_up', 'cancelled'] as const;

const viewLabel = (view: string) => (view === 'week' ? t('schedule.bar.weekView') : t('schedule.bar.day'));

/** The schedule. */
export function ScheduleView(props: ViewProps<ScheduleScope>): Element {
  const s = props.scope;
  const hours = () => {
    const list: number[] = [];
    for (let m = Math.ceil(s.dayStart / 60) * 60; m < s.dayEnd; m += 60) list.push(m);
    return list;
  };
  const height = () => (s.dayEnd - s.dayStart) * PX_PER_MIN;
  const week = () => (s.view === 'week' && s.shownDate ? weekDays(s.shownDate) : []);
  const autoScroll = useAutoScroll();
  return (
    <div class="schedule">
      <header class="schedule-bar">
        <div class="row">
          <Button
            size="sm"
            icon="chevron-left"
            title={s.view === 'week' ? t('schedule.bar.prevWeek') : t('schedule.bar.prevDay')}
            onClick={() => void s.onShift(-1)}
          />
          <Button size="sm" onClick={() => void s.onToday()}>
            {t('schedule.bar.today')}
          </Button>
          <Button
            size="sm"
            icon="chevron-right"
            title={s.view === 'week' ? t('schedule.bar.nextWeek') : t('schedule.bar.nextDay')}
            onClick={() => void s.onShift(1)}
          />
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
          <Show when={s.view === 'day' && s.lodging.length}>
            <div class="lodging" role="group" aria-label={t('schedule.lodging.aria')}>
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
              class={['schedule', s.view === 'week' && 'agenda-week', s.loading && 'agenda-loading']}
              aria-busy={s.loading ? 'true' : 'false'}
              style={{ '--cols': String(Math.max(1, s.columns.length)) }}
            >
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
                      <Show when={card.steps.some((step) => step.status === 'confirmed')}>
                        <Button size="sm" onClick={() => void card.onAdvance('confirmed')}>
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
