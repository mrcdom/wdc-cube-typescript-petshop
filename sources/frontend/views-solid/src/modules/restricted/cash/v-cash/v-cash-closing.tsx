/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CashClosingScope, CLOSING_STEP_COUNT, DENOMINATIONS } from 'petshop-frontend-presentation/cash';
import { t } from 'petshop-frontend-presentation/i18n';
import { Button, Checkbox } from '../../../../components/ui';
import { differenceClass } from './helpers';

/** Fechamento do caixa (assistente em 4 passos). */
export function CashClosingView(props: ViewProps<CashClosingScope>): Element {
  const s = props.scope;
  return (
    <div class="stack closing">
      <ol class="hsteps" aria-label={t('cash.closing.stepsLabel')}>
        <For each={s.stepCaptions}>
          {(caption, index) => {
            const n = () => index() + 1;
            return (
              <li class={['hstep', n() < s.step && 'hstep-done', n() === s.step && 'hstep-current']}>
                <button
                  type="button"
                  disabled={s.loading || s.saving || n() > s.step}
                  aria-current={n() === s.step ? 'step' : undefined}
                  onClick={() => void s.onGoStep(n())}
                >
                  <span class="hstep-mark">{n() < s.step ? '✓' : n()}</span>
                  {caption}
                </button>
              </li>
            );
          }}
        </For>
      </ol>

      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={s.loading}>
        <p class="muted">{t('cash.closing.loading')}</p>
      </Show>

      <Show when={!s.loading && !s.error}>
        <Show when={s.step === 1}>
          <div class="closing-count">
            <For each={DENOMINATIONS}>
              {(denomination, index) => (
                <label class={['closing-coin', denomination.coin && 'closing-is-coin']}>
                  <span class="closing-coin-label">{denomination.label}</span>
                  <input
                    class="input"
                    type="number"
                    min={0}
                    step={1}
                    inputmode="numeric"
                    value={s.counts[index()] ?? 0}
                    onInput={(event) => s.onSyncCount(index(), event.currentTarget.value)}
                  />
                  <span class="closing-sub">{s.subtotalLabels[index()]}</span>
                </label>
              )}
            </For>
          </div>
          <div class="row">
            <Button size="sm" variant="ghost" onClick={() => void s.onClear()}>
              {t('cash.closing.clear')}
            </Button>
            <div class="spacer" />
            <span>
              {t('cash.closing.countedPrefix')} <strong>{s.countedLabel}</strong>
            </span>
          </div>
        </Show>

        <Show when={s.step === 2}>
          <dl class="value-list">
            <For each={s.checkLines}>
              {([label, value], index) => (
                <>
                  <dt class={index() >= s.checkLines.length - 2 ? 'value-strong' : undefined}>{label}</dt>
                  <dd class={index() >= s.checkLines.length - 2 ? 'value-strong' : undefined}>{value}</dd>
                </>
              )}
            </For>
          </dl>
          <Show when={s.methods.length}>
            <details class="closing-methods">
              <summary>{t('cash.closing.otherMethods')}</summary>
              <dl class="value-list">
                <For each={s.methods}>
                  {(line) => (
                    <>
                      <dt>{line.label}</dt>
                      <dd>{line.amountLabel}</dd>
                    </>
                  )}
                </For>
              </dl>
            </details>
          </Show>
        </Show>

        <Show when={s.step === 3}>
          <div class={['closing-diff', s.difference === 0 ? 'closing-diff-ok' : 'closing-diff-bad']}>
            <strong>{s.differenceLabel}</strong>
            <span>{s.differenceText}</span>
          </div>
          <Show when={s.difference !== 0}>
            <Checkbox label={t('cash.closing.acknowledge')} checked={s.acknowledged} onChange={(value) => void s.onAcknowledge(value)} />
          </Show>
        </Show>

        <Show when={s.step === 4}>
          <dl class="value-list">
            <dt>{t('cash.expected')}</dt>
            <dd>{s.expectedLabel}</dd>
            <dt>{t('cash.closing.counted')}</dt>
            <dd>{s.countedLabel}</dd>
            <dt class="value-strong">{t('cash.difference')}</dt>
            <dd class={['value-strong', differenceClass(s.difference)]}>{s.differenceLabel}</dd>
          </dl>
          <Show when={s.draftsWarning}>
            <p class="notice cash-warn" role="status">
              {s.draftsWarning}
            </p>
            <Checkbox label={t('cash.closing.force')} checked={s.force} onChange={(value) => void s.onForce(value)} />
          </Show>
        </Show>

        <Show when={s.stepError}>
          <p class="form-error" role="alert">
            {s.stepError}
          </p>
        </Show>
      </Show>

      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Show when={s.step > 1}>
          <Button disabled={s.saving} onClick={() => void s.onGoStep(s.step - 1)}>
            {t('cash.closing.back')}
          </Button>
        </Show>
        <Show
          when={s.step < CLOSING_STEP_COUNT}
          fallback={
            <Button variant="primary" disabled={!s.canConfirm} onClick={() => void s.onConfirm()}>
              {s.saving ? t('cash.closing.closing') : t('cash.closeRegister')}
            </Button>
          }
        >
          <Button variant="primary" disabled={s.loading || !!s.error} onClick={() => void s.onGoStep(s.step + 1)}>
            {t('cash.closing.next')}
          </Button>
        </Show>
      </div>
    </div>
  );
}
