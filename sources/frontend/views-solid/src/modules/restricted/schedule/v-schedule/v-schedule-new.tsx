/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { createSignal, For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ScheduleNewScope } from 'petshop-frontend-presentation/schedule';
import { t } from 'petshop-frontend-presentation/i18n';
import { Autocomplete, Button, Checkbox, DateField, Select, TextField } from '../../../../components/ui';

/** Local date of a `Date` (`yyyy-mm-dd`). */
function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// :: Screen

const STEP_KEYS = ['customer', 'pet', 'services', 'time', 'confirm'] as const;

/** New booking wizard (dialog). */
export function ScheduleNewView(props: ViewProps<ScheduleNewScope>): Element {
  const s = props.scope;
  const [customerText, setCustomerText] = createSignal('');
  const toggleService = (id: number, on: boolean) => {
    const next = on ? [...s.services, id] : s.services.filter((other) => other !== id);
    // in the order of the offered list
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
            text={customerText()}
            onText={setCustomerText}
            selectedId={s.customer}
            selectedLabel={s.customerLabel}
            find={(text) => s.findCustomers(text)}
            onPick={(id) => void s.onPickCustomer(id)}
            onClear={() => setCustomerText('')}
          />
        </Show>

        <Show when={s.step === 2}>
          <h3 class="wizard-title">{t('schedule.new.whichPet')}</h3>
          <Show when={!s.loading} fallback={<p class="muted">{t('schedule.new.loadingPets')}</p>}>
            <Show when={s.pets.length} fallback={<p class="muted">{t('schedule.new.noPets')}</p>}>
              <div class="pet-choices" role="radiogroup" aria-label={t('schedule.new.pet')}>
                <For each={s.pets}>
                  {(pet) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={pet.id === s.pet ? 'true' : 'false'}
                      class={['pet-choice', pet.id === s.pet && 'pet-choice-on']}
                      onClick={() => void s.onPickPet(pet.id)}
                    >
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
            <TextField
              class="slot-from"
              label={t('schedule.new.from')}
              placeholder={t('schedule.new.fromPlaceholder')}
              value={s.fromTime}
              onInput={s.onSyncFromTime}
            />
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
          <TextField
            label={t('schedule.new.notes')}
            multiline
            value={s.notes}
            onInput={s.onSyncNotes}
            description={s.notesCounter}
            error={s.notesTooLong ? t('schedule.new.tooLong') : undefined}
          />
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

// :: Visit
