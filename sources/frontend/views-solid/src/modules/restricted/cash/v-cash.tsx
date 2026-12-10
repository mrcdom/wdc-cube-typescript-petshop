/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Caixa: o dia escolhido, os passos do dia (abrir → receber → fechar) como passos verticais, os quadros de
 * valores, sangrias e suprimentos, os últimos dias; os diálogos de sangria/suprimento e do fechamento
 * (assistente com contagem de cédulas e moedas).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { CashClosingScope, CashScope, CashWithdrawalScope, CLOSING_STEP_COUNT, DENOMINATIONS } from 'petshop-frontend-presentation/cash';
import { t } from 'petshop-frontend-presentation/i18n';
import { Badge, Button, Card, Checkbox, DataGrid, DateField, PageHeader, RadioGroup, TextField, type GridColumn, type Tone } from '../../../components/ui';
import './cash.css';

type MovementLine = CashScope['movements'][number];
type HistoryLine = CashScope['history'][number];

/** Data local de um `Date` (`aaaa-mm-dd`). */
function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Cor de uma diferença (sobra, falta ou nada). */
function differenceClass(cents: number | null): string | undefined {
  if (cents === null || cents === 0) return undefined;
  return cents < 0 ? 'cash-minus' : 'cash-plus';
}

/** Colunas dos movimentos (função: o texto sai no idioma escolhido na partida). */
const movementColumns = (): GridColumn<MovementLine>[] => [
  { id: 'at', header: t('cash.col.time'), width: '80px', cell: (m) => m.atLabel },
  { id: 'kind', header: t('cash.col.kind'), width: '110px', cell: (m) => m.kindLabel },
  { id: 'note', header: t('cash.col.note'), width: 'minmax(160px, 2fr)', cell: (m) => <span>{m.note || '—'}</span> },
  { id: 'amount', header: t('cash.col.amount'), align: 'right', width: '120px', cell: (m) => <strong class={m.amount < 0 ? 'cash-minus' : 'cash-plus'}>{m.amountLabel}</strong> },
];

/** Colunas do histórico. */
const historyColumns = (): GridColumn<HistoryLine>[] => [
  { id: 'date', header: t('cash.col.day'), width: '140px', cell: (h) => h.dateLabel },
  { id: 'status', header: t('cash.col.status'), width: '100px', cell: (h) => <Badge tone={h.closingLabel === '—' ? 'warn' : 'ok'}>{h.statusLabel}</Badge> },
  { id: 'sales', header: t('cash.col.sales'), align: 'right', width: '80px', cell: (h) => h.saleCount },
  { id: 'opening', header: t('cash.col.opening'), align: 'right', width: '110px', cell: (h) => h.openingLabel },
  { id: 'expected', header: t('cash.col.expected'), align: 'right', width: '110px', cell: (h) => h.expectedLabel },
  { id: 'closing', header: t('cash.col.counted'), align: 'right', width: '110px', cell: (h) => h.closingLabel },
  { id: 'difference', header: t('cash.col.difference'), align: 'right', width: '130px', cell: (h) => <strong class={differenceClass(h.difference)}>{h.differenceLabel}</strong> },
];

/** Tela do caixa. */
export function CashView(props: ViewProps<CashScope>): Element {
  const s = props.scope;
  const statusTone = (): Tone => (s.status === 'aberto' ? 'ok' : s.status === 'fechado' ? 'neutral' : 'warn');
  return (
    <div class="cash">
      <PageHeader
        title={s.title}
        subtitle={s.dayLabel}
        actions={
          <>
            <Button disabled={!s.canMove} onClick={() => void s.onMovement()}>
              {t('cash.movementButton')}
            </Button>
            <Button variant="primary" disabled={!s.canMove} onClick={() => void s.onCloseRegister()}>
              {t('cash.closeRegister')}
            </Button>
          </>
        }
      />
      <div class="toolbar">
        <DateField label={t('cash.day')} value={s.day} max={s.today} onChange={(date) => void (date ? s.onSelectDate(isoOf(date)) : s.onToday())} />
        <Button disabled={s.isToday} onClick={() => void s.onToday()}>
          {t('cash.todayButton')}
        </Button>
        <span class="toolbar-note">
          <Badge tone={statusTone()}>{s.statusLabel}</Badge>
        </span>
      </div>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('cash.retry')}
          </Button>
        </p>
      </Show>

      <div class={['cash-layout', s.loading && 'cash-loading']} aria-busy={s.loading ? 'true' : 'false'}>
        <Card title={t('cash.daySteps')} class="cash-steps-card">
          <ol class="vsteps">
            <For each={s.daySteps}>
              {(step, index) => (
                <li class={['vstep', index() < s.stepIndex && 'vstep-done', index() === s.stepIndex && 'vstep-current']} aria-current={index() === s.stepIndex ? 'step' : undefined}>
                  <span class="vstep-mark">{index() < s.stepIndex ? '✓' : index() + 1}</span>
                  <div class="vstep-text">
                    <strong>{step.caption}</strong>
                    <Show when={index() === s.stepIndex}>
                      <span class="muted">{step.description}</span>
                    </Show>
                  </div>
                </li>
              )}
            </For>
          </ol>
          <Show when={s.canOpen}>
            <div class="stack cash-open">
              <TextField label={t('cash.openingValue')} value={s.openingText} onInput={s.onSyncOpening} error={s.openError || undefined} onEnter={() => void s.onOpenRegister()} />
              <Button variant="primary" disabled={s.openingBusy} onClick={() => void s.onOpenRegister()}>
                {s.openingBusy ? t('cash.opening') : t('cash.openRegister')}
              </Button>
            </div>
          </Show>
        </Card>

        <div class="stack">
          <div class="cash-boards">
            <Card title={t('cash.drawer')}>
              <dl class="value-list">
                <dt>{t('cash.openingChange')}</dt>
                <dd>{s.openingLabel}</dd>
                <dt>{t('cash.cashSales')}</dt>
                <dd>{s.cashSalesLabel}</dd>
                <dt>{t('cash.supplies')}</dt>
                <dd>{s.suppliesLabel}</dd>
                <dt>{t('cash.withdrawals')}</dt>
                <dd class={s.withdrawals ? 'cash-minus' : undefined}>{s.withdrawalsLabel}</dd>
                <dt class="value-strong">{t('cash.expected')}</dt>
                <dd class="value-strong">{s.expectedLabel}</dd>
                <dt>{t('cash.countedAtClosing')}</dt>
                <dd>{s.closingLabel}</dd>
                <dt>{t('cash.difference')}</dt>
                <dd class={differenceClass(s.difference)}>{s.differenceLabel}</dd>
              </dl>
            </Card>
            <Card title={t('cash.byMethod')} actions={<span class="muted">{s.saleCountLabel}</span>}>
              <dl class="value-list">
                <For each={s.methods}>
                  {(line) => (
                    <>
                      <dt>{line.label}</dt>
                      <dd>{line.amountLabel}</dd>
                    </>
                  )}
                </For>
                <dt class="value-strong">{t('cash.total')}</dt>
                <dd class="value-strong">{s.receivedLabel}</dd>
              </dl>
            </Card>
          </div>
          <Card title={t('cash.movements')}>
            <DataGrid class="cash-grid" ariaLabel={t('cash.movements')} rowKey={(m) => m.key} columns={movementColumns()} rows={s.movements} empty={t('cash.noMovements')} />
          </Card>
        </div>
      </div>

      <Card title={t('cash.last30')}>
        <DataGrid
          class="cash-history"
          ariaLabel={t('cash.last30')}
          rowKey={(h) => h.date}
          columns={historyColumns()}
          rows={s.history}
          onRowClick={(row) => void s.onSelectDate(row.date)}
          loading={s.loading}
          empty={t('cash.noHistory')}
        />
      </Card>
    </div>
  );
}

/** Sangria ou suprimento (diálogo). */
export function CashWithdrawalView(props: ViewProps<CashWithdrawalScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <RadioGroup
        label={t('cash.withdrawal.kind')}
        options={s.kindOptions.map((label, index) => ({ value: String(index), label }))}
        value={String(s.kindIndex)}
        onChange={(value) => void s.onSelectKind(Number(value))}
      />
      <p class="muted">{s.drawerLabel}</p>
      <TextField label={t('cash.withdrawal.amount')} value={s.amountText} onInput={s.onSyncAmount} placeholder={t('cash.withdrawal.amountPlaceholder')} error={s.amountError || undefined} description={s.afterLabel} autofocus />
      <TextField label={t('cash.withdrawal.note')} multiline value={s.note} onInput={s.onSyncNote} description={s.noteCountLabel} />
      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
          {s.saving ? t('cash.withdrawal.saving') : t('cash.withdrawal.save')}
        </Button>
      </div>
    </div>
  );
}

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
                <button type="button" disabled={s.loading || s.saving || n() > s.step} aria-current={n() === s.step ? 'step' : undefined} onClick={() => void s.onGoStep(n())}>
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

/** Registra as views do caixa. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CashScope, CashView);
  rv(CashWithdrawalScope, CashWithdrawalView);
  rv(CashClosingScope, CashClosingView);
}
