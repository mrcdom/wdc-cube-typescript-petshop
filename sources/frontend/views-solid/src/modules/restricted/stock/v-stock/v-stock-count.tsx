/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { StockCountScope, type CountRow } from 'petshop-frontend-presentation/stock';
import { Button, ClientGrid, Select, type ClientColumn } from '../../../../components/ui';
import { CountInput } from './count-input';
import { quantity } from './helpers';

/** Inventário (diálogo). */
export function StockCountView(props: ViewProps<StockCountScope>): Element {
  const s = props.scope;
  const columns: ClientColumn<CountRow>[] = [
    { id: 'sku', header: t('stock.col.sku'), width: '100px', value: (r) => r.sku },
    { id: 'productName', header: t('stock.col.product'), width: 'minmax(200px, 3fr)', value: (r) => r.productName },
    { id: 'categoryName', header: t('stock.col.category'), width: 'minmax(120px, 1fr)', value: (r) => r.categoryName },
    { id: 'expected', header: t('stock.col.system'), align: 'right', width: '90px', value: (r) => r.expected, format: quantity },
    {
      id: 'counted',
      header: t('stock.col.counted'),
      align: 'right',
      width: '100px',
      value: (r) => r.counted ?? '',
      cell: (r) => <CountInput row={r} onCount={(value) => void s.onCount(r.productId, value)} />,
    },
    {
      id: 'diff',
      header: t('stock.col.diff'),
      align: 'right',
      width: '100px',
      value: (r) => r.diff ?? '',
      cell: (r) => <strong class={r.diff ? (r.diff < 0 ? 'stock-out_of_stock' : 'stock-ok') : undefined}>{r.diffText}</strong>,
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
        <ClientGrid
          class="stock-count-grid"
          ariaLabel={t('stock.counting.grid')}
          columns={columns}
          rows={s.rows}
          rowKey={(r) => r.productId}
          loading={s.loading}
          rowHeight={40}
        />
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
