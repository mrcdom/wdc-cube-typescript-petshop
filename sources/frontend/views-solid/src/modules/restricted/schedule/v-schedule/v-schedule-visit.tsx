/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ScheduleVisitScope } from 'petshop-frontend-presentation/schedule';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, TextField } from '../../../../components/ui';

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
                <Button
                  variant={step.status === 'cancelled' ? 'danger' : 'primary'}
                  size="sm"
                  disabled={s.saving}
                  onClick={() => void s.onAdvance(step.status)}
                >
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
