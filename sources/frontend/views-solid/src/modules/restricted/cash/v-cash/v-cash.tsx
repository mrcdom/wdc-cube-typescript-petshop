/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { CashScope } from 'petshop-frontend-presentation/cash';
import { t } from 'petshop-frontend-presentation/i18n';
import { Badge, Button, Card, DataGrid, DateField, PageHeader, TextField, type GridColumn, type Tone } from '../../../../components/ui';
import { differenceClass } from './helpers';

type MovementLine = CashScope['movements'][number];

type HistoryLine = CashScope['history'][number];

/** Local date of a `Date` (`yyyy-mm-dd`). */
function isoOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Movement columns (a function: the text comes out in the language picked at startup). */
const movementColumns = (): GridColumn<MovementLine>[] => [
  { id: 'at', header: t('cash.col.time'), width: '80px', cell: (m) => m.atLabel },
  { id: 'kind', header: t('cash.col.kind'), width: '110px', cell: (m) => m.kindLabel },
  { id: 'note', header: t('cash.col.note'), width: 'minmax(160px, 2fr)', cell: (m) => <span>{m.note || '—'}</span> },
  {
    id: 'amount',
    header: t('cash.col.amount'),
    align: 'right',
    width: '120px',
    cell: (m) => <strong class={m.amount < 0 ? 'cash-minus' : 'cash-plus'}>{m.amountLabel}</strong>,
  },
];

/** History columns. */
const historyColumns = (): GridColumn<HistoryLine>[] => [
  { id: 'date', header: t('cash.col.day'), width: '140px', cell: (h) => h.dateLabel },
  { id: 'status', header: t('cash.col.status'), width: '100px', cell: (h) => <Badge tone={h.closingLabel === '—' ? 'warn' : 'ok'}>{h.statusLabel}</Badge> },
  { id: 'sales', header: t('cash.col.sales'), align: 'right', width: '80px', cell: (h) => h.saleCount },
  { id: 'opening', header: t('cash.col.opening'), align: 'right', width: '110px', cell: (h) => h.openingLabel },
  { id: 'expected', header: t('cash.col.expected'), align: 'right', width: '110px', cell: (h) => h.expectedLabel },
  { id: 'closing', header: t('cash.col.counted'), align: 'right', width: '110px', cell: (h) => h.closingLabel },
  {
    id: 'difference',
    header: t('cash.col.difference'),
    align: 'right',
    width: '130px',
    cell: (h) => <strong class={differenceClass(h.difference)}>{h.differenceLabel}</strong>,
  },
];

/** Cash register screen. */
export function CashView(props: ViewProps<CashScope>): Element {
  const s = props.scope;
  const statusTone = (): Tone => (s.status === 'open' ? 'ok' : s.status === 'closed' ? 'neutral' : 'warn');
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
                <li
                  class={['vstep', index() < s.stepIndex && 'vstep-done', index() === s.stepIndex && 'vstep-current']}
                  aria-current={index() === s.stepIndex ? 'step' : undefined}
                >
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
              <TextField
                label={t('cash.openingValue')}
                value={s.openingText}
                onInput={s.onSyncOpening}
                error={s.openError || undefined}
                onEnter={() => void s.onOpenRegister()}
              />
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
            <DataGrid
              class="cash-grid"
              ariaLabel={t('cash.movements')}
              rowKey={(m) => m.key}
              columns={movementColumns()}
              rows={s.movements}
              empty={t('cash.noMovements')}
            />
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
