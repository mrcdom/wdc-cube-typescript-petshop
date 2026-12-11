/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { SaleDetailScope } from 'petshop-frontend-presentation/sales';
import { t } from 'petshop-frontend-presentation/i18n';
import { Badge, Button, DataGrid, type GridColumn, type Tone } from '../../../../components/ui';
import { columns } from './helpers';

type SaleItemLine = SaleDetailScope['items'][number];

const STATUS_TONES: Record<string, Tone> = { paid: 'ok', cancelled: 'danger', draft: 'warn' };

/** Columns of the sale items. */
const itemColumns = (): GridColumn<SaleItemLine>[] => [
  { id: 'name', header: t('sales.col.item'), width: 'minmax(200px, 3fr)', cell: (i) => <span>{i.name}</span> },
  { id: 'kind', header: t('sales.col.kind'), width: '100px', cell: (i) => i.kindLabel },
  { id: 'qty', header: t('sales.col.qty'), align: 'right', width: '70px', cell: (i) => i.quantity },
  { id: 'price', header: t('sales.col.price'), align: 'right', width: '110px', cell: (i) => i.priceLabel },
  { id: 'discount', header: t('sales.col.discount'), align: 'right', width: '100px', cell: (i) => (i.discount ? i.discountLabel : '') },
  { id: 'subtotal', header: t('sales.col.subtotal'), align: 'right', width: '110px', cell: (i) => i.subtotalLabel },
];

/** Sale detail (dialog). With the receipt open, the dialog shows the receipt and the print button. */
export function SaleDetailView(props: ViewProps<SaleDetailScope>): Element {
  const s = props.scope;
  let frame: HTMLIFrameElement | undefined;
  return (
    <Show
      when={!s.receiptHtml}
      fallback={
        <div class="stack">
          {/* sandbox without scripts: the receipt is HTML assembled by the presentation, only to read and print */}
          <iframe
            ref={(el) => (frame = el)}
            class="receipt-frame"
            title={t('sales.detail.receipt')}
            sandbox="allow-modals allow-same-origin"
            srcdoc={s.receiptHtml}
          />
          <div class="form-actions">
            <Button onClick={() => void s.onHideReceipt()}>{t('sales.detail.backToSale')}</Button>
            <Button variant="primary" onClick={() => frame?.contentWindow?.print()}>
              {t('sales.detail.print')}
            </Button>
          </div>
        </div>
      }
    >
      <div class="stack">
        <Show when={s.error}>
          <p class="form-error" role="alert">
            {s.error}{' '}
            <Button size="sm" onClick={() => void s.onRetry()}>
              {t('sales.detail.retry')}
            </Button>
          </p>
        </Show>
        <div class="row">
          <span class="muted">{s.loading ? t('sales.loading') : s.headline}</span>
          <div class="spacer" />
          <Show when={s.status}>
            <Badge tone={STATUS_TONES[s.status!] ?? 'neutral'}>{s.statusLabel}</Badge>
          </Show>
        </div>
        <div>{s.customerLabel}</div>
        <DataGrid class="sale-items" ariaLabel={t('sales.detail.items')} columns={itemColumns()} rows={s.items} loading={s.loading} empty="" />
        <div class="sale-foot">
          <div>
            <div class="field-label">{t('sales.paymentLabel')}</div>
            {s.payments.map((line) => (
              <div>{line}</div>
            ))}
          </div>
          <div class="sale-total">
            <span>{t('sales.col.total')}</span>
            <strong>{s.totalLabel}</strong>
          </div>
        </div>
        <div class="form-actions">
          <Show when={s.canCancel}>
            <Button variant="danger" disabled={s.cancelling} onClick={() => void s.onCancelSale()}>
              {s.cancelling ? t('sales.detail.cancelling') : t('sales.detail.cancelSale')}
            </Button>
          </Show>
          <Button disabled={s.loadingReceipt || s.loading} onClick={() => void s.onShowReceipt()}>
            {s.loadingReceipt ? t('sales.detail.opening') : t('sales.detail.viewReceipt')}
          </Button>
          <Button variant="primary" onClick={() => void s.onClose()}>
            {t('common.close')}
          </Button>
        </div>
      </div>
    </Show>
  );
}
