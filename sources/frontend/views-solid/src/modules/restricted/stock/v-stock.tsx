/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Estoque: indicadores, agrupamento e "só com alerta"; grade no cliente com filtros por coluna, grupos com
 * soma, totais e ações por linha. Diálogos de movimento (entrada, saída, ajuste) e de inventário.
 */
import { For, Show, type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { formatMoney } from 'petshop-frontend-presentation/domain';
import { STOCK_GROUPINGS, StockCountScope, StockMovementScope, StockScope, type CountRow, type StockGridRow } from 'petshop-frontend-presentation/stock';
import { Slot } from '../../../components/slot';
import { DIALOG_SIZES } from '../../v-root';
import { Button, Checkbox, ClientGrid, MenuButton, PageHeader, RadioGroup, Select, TextField, type ClientColumn } from '../../../components/ui';
import '../customers/customers.css';
import './stock.css';

const reais = (value: number) => formatMoney(Math.round(value * 100));
const quantity = (value: number) => I18n.INSTANCE.number(value);

/** Tela do estoque. */
export function StockView(props: ViewProps<StockScope>): Element {
  const s = props.scope;
  const columns: ClientColumn<StockGridRow>[] = [
    { id: 'sku', header: t('stock.col.sku'), width: '110px', value: (r) => r.sku },
    { id: 'productName', header: t('stock.col.product'), width: 'minmax(220px, 3fr)', value: (r) => r.productName },
    { id: 'categoryName', header: t('stock.col.category'), width: 'minmax(140px, 1.4fr)', value: (r) => r.categoryName },
    { id: 'supplierName', header: t('stock.col.supplier'), width: 'minmax(140px, 1.4fr)', value: (r) => r.supplierName },
    { id: 'quantity', header: t('stock.col.quantity'), align: 'right', width: '90px', value: (r) => r.quantity, format: quantity, sum: true },
    { id: 'minimum', header: t('stock.col.minimum'), align: 'right', width: '90px', value: (r) => r.minimum, format: quantity },
    { id: 'shortage', header: t('stock.col.shortage'), align: 'right', width: '80px', value: (r) => r.shortage, format: quantity, sum: true },
    { id: 'statusLabel', header: t('stock.col.status'), width: '110px', value: (r) => r.statusLabel, cell: (r) => <strong class={`stock-${r.status}`}>{r.statusLabel}</strong> },
    { id: 'cost', header: t('stock.col.cost'), align: 'right', width: '110px', value: (r) => r.cost, format: reais },
    { id: 'value', header: t('stock.col.value'), align: 'right', width: '130px', value: (r) => r.value, format: reais, sum: true },
    { id: 'batch', header: t('stock.col.batch'), width: '100px', value: (r) => r.batch },
    { id: 'expires', header: t('stock.col.expires'), width: '110px', value: (r) => r.expires },
    {
      id: 'actions',
      header: '',
      plain: true,
      align: 'center',
      width: '100px',
      value: () => '',
      cell: (r) => (
        <MenuButton
          label={t('stock.actions')}
          ariaLabel={t('stock.actionsOf', { name: r.productName })}
          actions={[
            { label: t('stock.movement.kinds.entrada'), onSelect: () => void s.onMove(r.productId, 'entrada') },
            { label: t('stock.movement.kinds.saida'), onSelect: () => void s.onMove(r.productId, 'saida') },
            { label: t('stock.movement.kinds.ajuste'), onSelect: () => void s.onMove(r.productId, 'ajuste') },
            { label: t('stock.openProduct'), onSelect: () => void s.onOpenProduct(r.productId) },
          ]}
        />
      ),
    },
  ];
  return (
    <div class="page-fill">
      <PageHeader
        title={t('stock.title')}
        subtitle={s.unitName ? t('stock.unit', { name: s.unitName }) : undefined}
        actions={
          <>
            <Button onClick={() => void s.onCount()}>{t('stock.count')}</Button>
            <Button variant="primary" onClick={() => void s.onNewMovement()}>
              {t('stock.newMovement')}
            </Button>
          </>
        }
      />
      <div class="kpis stock-kpis">
        <div class="kpi">
          <strong>{s.productCountLabel}</strong>
          <span>{t('stock.kpiProducts')}</span>
        </div>
        <div class="kpi">
          <strong>{s.totalValueLabel}</strong>
          <span>{t('stock.kpiValue')}</span>
        </div>
        <div class="kpi stock-kpi-warn">
          <strong>{s.alertLabel}</strong>
          <span>{t('stock.kpiAlerts')}</span>
        </div>
        <div class="kpi stock-kpi-danger">
          <strong>{s.zeroLabel}</strong>
          <span>{t('stock.kpiZero')}</span>
        </div>
      </div>
      <div class="toolbar">
        <Select
          label={t('stock.groupBy')}
          options={s.groupingLabels.map((label, index) => ({ value: String(index), label }))}
          value={String(s.groupingIndex)}
          onChange={(value) => void s.onGroupBy(Number(value) === 0 ? undefined : STOCK_GROUPINGS[Number(value) - 1])}
        />
        <Checkbox label={t('stock.alertsOnly')} checked={s.alertsOnly} onChange={(value) => void s.onAlertsOnly(value)} />
        <Button size="sm" variant="ghost" onClick={() => void s.onRefresh()}>
          {t('stock.refresh')}
        </Button>
        <span class="toolbar-note">{s.shownLabel}</span>
      </div>
      <ClientGrid
        ariaLabel={t('stock.title')}
        columns={columns}
        rows={s.rows}
        rowKey={(r) => r.productId}
        groupBy={s.grouping[0]}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRefresh()}
        empty={s.alertsOnly ? t('stock.emptyAlerts') : t('stock.emptyUnit')}
      />
    </div>
  );
}

/** Movimento de estoque (diálogo). */
export function StockMovementView(props: ViewProps<StockMovementScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}
        </p>
      </Show>
      <Show when={s.product !== undefined} fallback={<Slot scope={s.picker} />}>
        <div class="row stock-product">
          <Show when={s.imageUrl}>
            <img class="stock-product-img" src={s.imageUrl} alt="" />
          </Show>
          <div class="stack stock-product-text">
            <strong>{s.loading ? t('stock.movement.loading') : s.productName}</strong>
            <span class="muted">
              {s.sku} · {s.unitName} · {t('stock.movement.minimum', { qty: quantity(s.minimum) })}
            </span>
          </div>
          <div class="spacer" />
          <Button size="sm" variant="ghost" onClick={() => void s.onChangeProduct()}>
            {t('stock.movement.changeProduct')}
          </Button>
        </div>
      </Show>
      <RadioGroup
        label={t('stock.movement.kind')}
        options={s.kindLabels.map((label, index) => ({ value: String(index), label }))}
        value={String(s.kindIndex)}
        onChange={(value) => void s.onPickKind(Number(value))}
      />
      <TextField
        label={s.quantityCaption}
        value={s.quantityText}
        onInput={s.onSyncQuantity}
        error={s.quantityError ?? undefined}
        description={s.resultLabel}
        onEnter={() => s.canSave && void s.onSave()}
      />
      <Show when={s.recent.length}>
        <div>
          <div class="field-label">{t('stock.movement.recent')}</div>
          <ul class="stock-recent">
            <For each={s.recent}>
              {(movement) => (
                <li>
                  <span class="muted">{movement.at}</span>
                  <span>{movement.kindLabel}</span>
                  <strong class={movement.negative ? 'stock-zerado' : 'stock-ok'}>{movement.quantity}</strong>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
          {s.saving ? t('stock.movement.saving') : t('stock.movement.save')}
        </Button>
      </div>
    </div>
  );
}

/** Contagem de um produto: vazio apaga; Enter ou sair grava. */
function CountInput(props: { row: CountRow; onCount: (value: number | null) => void }): Element {
  const commit = (input: HTMLInputElement) => {
    const text = input.value.trim();
    if (!text) return props.row.counted !== null && props.onCount(null);
    const value = Number(text);
    if (!Number.isInteger(value) || value < 0) {
      input.value = props.row.counted === null ? '' : String(props.row.counted);
      return;
    }
    if (value !== props.row.counted) props.onCount(value);
  };
  return (
    <input
      class="input stock-count-input"
      type="number"
      min={0}
      step={1}
      inputmode="numeric"
      aria-label={t('stock.counting.countedOf', { name: props.row.productName })}
      value={props.row.counted ?? ''}
      onChange={(event) => commit(event.currentTarget)}
      onKeyDown={(event) => event.key === 'Enter' && commit(event.currentTarget)}
    />
  );
}

/** Inventário (diálogo). */
export function StockCountView(props: ViewProps<StockCountScope>): Element {
  const s = props.scope;
  const columns: ClientColumn<CountRow>[] = [
    { id: 'sku', header: t('stock.col.sku'), width: '100px', value: (r) => r.sku },
    { id: 'productName', header: t('stock.col.product'), width: 'minmax(200px, 3fr)', value: (r) => r.productName },
    { id: 'categoryName', header: t('stock.col.category'), width: 'minmax(120px, 1fr)', value: (r) => r.categoryName },
    { id: 'expected', header: t('stock.col.system'), align: 'right', width: '90px', value: (r) => r.expected, format: quantity },
    { id: 'counted', header: t('stock.col.counted'), align: 'right', width: '100px', value: (r) => r.counted ?? '', cell: (r) => <CountInput row={r} onCount={(value) => void s.onCount(r.productId, value)} /> },
    {
      id: 'diff',
      header: t('stock.col.diff'),
      align: 'right',
      width: '100px',
      value: (r) => r.diff ?? '',
      cell: (r) => <strong class={r.diff ? (r.diff < 0 ? 'stock-zerado' : 'stock-ok') : undefined}>{r.diffText}</strong>,
    },
  ];
  return (
    <div class="stack">
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <div class="row stock-count-head">
        <Select
          label={t('stock.counting.category')}
          placeholder={t('stock.counting.choose')}
          options={s.categories.map((category, index) => ({ value: String(index), label: category.label }))}
          value={s.categoryIndex < 0 ? '' : String(s.categoryIndex)}
          onChange={(value) => void s.onPickCategory(Number(value))}
        />
        <span class="muted">{s.summary}</span>
      </div>
      <Show when={s.category !== undefined}>
        <ClientGrid class="stock-count-grid" ariaLabel={t('stock.counting.grid')} columns={columns} rows={s.rows} rowKey={(r) => r.productId} loading={s.loading} rowHeight={40} />
      </Show>
      <div class="form-actions">
        <Button variant="ghost" disabled={!s.rows.length || s.saving} onClick={() => void s.onFillExpected()}>
          {t('stock.counting.fill')}
        </Button>
        <Button variant="ghost" disabled={!s.countedCount || s.saving} onClick={() => void s.onClear()}>
          {t('stock.counting.clear')}
        </Button>
        <div class="spacer" />
        <Button onClick={() => void s.onClose()}>{t('common.close')}</Button>
        <Button variant="primary" disabled={!s.canApply} onClick={() => void s.onApply()}>
          {s.saving ? t('stock.counting.applying') : t('stock.counting.apply')}
        </Button>
      </div>
    </div>
  );
}

/** Registra as views do estoque. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(StockScope, StockView);
  rv(StockMovementScope, StockMovementView);
  rv(StockCountScope, StockCountView);
  DIALOG_SIZES.set(StockCountScope, 'lg');
}
