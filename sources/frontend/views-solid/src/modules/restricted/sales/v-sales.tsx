/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vendas: filtros (período, vendedor, forma de pagamento), grade paginada no servidor, exportação CSV e o detalhe
 * da venda em diálogo, com o recibo.
 */
import { Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { SaleDetailScope, SalesScope } from 'petshop-frontend-presentation/sales';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../components/slot';
import { Badge, Button, DataGrid, PageHeader, Pagination, Select, type GridColumn, type Tone } from '../../../components/ui';
import './sales.css';

type SaleLine = SalesScope['rows'][number];
type SaleItemLine = SaleDetailScope['items'][number];

const STATUS_TONES: Record<string, Tone> = { paga: 'ok', cancelada: 'danger', rascunho: 'warn' };

/** Colunas da lista (função: o texto sai no idioma escolhido na partida). */
const columns = (): GridColumn<SaleLine>[] => [
  { id: 'id', header: t('sales.col.number'), sortable: true, align: 'right', width: '80px', cell: (r) => r.id },
  { id: 'at', header: t('sales.col.date'), sortable: true, width: '150px', cell: (r) => r.atLabel },
  { id: 'customerName', header: t('sales.col.customer'), sortable: true, width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.customerName || '—'}</span> },
  { id: 'sellerName', header: t('sales.col.seller'), sortable: true, width: 'minmax(140px, 1fr)', cell: (r) => <span>{r.sellerName}</span> },
  { id: 'itemCount', header: t('sales.col.items'), sortable: true, align: 'right', width: '80px', cell: (r) => r.itemCount },
  { id: 'methods', header: t('sales.col.payment'), width: 'minmax(120px, 1fr)', cell: (r) => <span>{r.methodsLabel}</span> },
  { id: 'status', header: t('sales.col.status'), sortable: true, width: '110px', cell: (r) => <strong class={`sale-${r.status}`}>{r.statusLabel}</strong> },
  { id: 'total', header: t('sales.col.total'), sortable: true, align: 'right', width: '120px', cell: (r) => r.totalLabel },
];

/** Lista de vendas. */
export function SalesView(props: ViewProps<SalesScope>): Element {
  const s = props.scope;
  const indexOptions = (labels: readonly string[]) => labels.map((label, index) => ({ value: String(index), label }));
  return (
    <div class="page-fill">
      <PageHeader
        title={s.title}
        subtitle={s.periodLabel}
        actions={
          <Button disabled={s.exporting || s.total === 0} onClick={() => void s.onExportCsv()}>
            {s.exporting ? t('sales.exporting') : t('sales.exportCsv')}
          </Button>
        }
      />
      <div class="toolbar">
        <Slot scope={s.periodPicker} />
        <Select
          label={t('sales.seller')}
          options={indexOptions(s.sellerOptions)}
          value={String(s.sellerIndex)}
          onChange={(value) => void s.onSelectSeller(Number(value))}
        />
        <Select
          label={t('sales.paymentLabel')}
          options={indexOptions(s.methodOptions)}
          value={String(s.methodIndex)}
          onChange={(value) => void s.onSelectMethod(Number(value))}
        />
        <span class="toolbar-note sales-summary">{s.summaryLabel}</span>
      </div>
      <Show when={s.exportNote}>
        <p class="notice" role="status">
          {s.exportNote}
        </p>
      </Show>
      <DataGrid
        ariaLabel={t('sections.vendas')}
        rowKey={(row) => row.id}
        columns={columns()}
        rows={s.rows}
        sort={s.effectiveSort}
        onSort={(sort) => void s.onGridRequest({ sort, page: 1 })}
        onRowClick={(row) => void s.onOpenSale(row.id)}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={t('sales.empty')}
        footer={<Pagination page={s.page} pageSize={s.pageSize} total={s.total} onPage={(page) => void s.onSelectPage(page)} />}
      />
    </div>
  );
}

/** Colunas dos itens da venda. */
const itemColumns = (): GridColumn<SaleItemLine>[] => [
  { id: 'name', header: t('sales.col.item'), width: 'minmax(200px, 3fr)', cell: (i) => <span>{i.name}</span> },
  { id: 'kind', header: t('sales.col.kind'), width: '100px', cell: (i) => i.kindLabel },
  { id: 'qty', header: t('sales.col.qty'), align: 'right', width: '70px', cell: (i) => i.quantity },
  { id: 'price', header: t('sales.col.price'), align: 'right', width: '110px', cell: (i) => i.priceLabel },
  { id: 'discount', header: t('sales.col.discount'), align: 'right', width: '100px', cell: (i) => (i.discount ? i.discountLabel : '') },
  { id: 'subtotal', header: t('sales.col.subtotal'), align: 'right', width: '110px', cell: (i) => i.subtotalLabel },
];

/** Detalhe da venda (diálogo). Com o recibo aberto, o diálogo mostra o recibo e o botão de imprimir. */
export function SaleDetailView(props: ViewProps<SaleDetailScope>): Element {
  const s = props.scope;
  let frame: HTMLIFrameElement | undefined;
  return (
    <Show
      when={!s.receiptHtml}
      fallback={
        <div class="stack">
          {/* sandbox sem scripts: o recibo é HTML montado pela apresentação, só para ler e imprimir */}
          <iframe ref={(el) => (frame = el)} class="receipt-frame" title={t('sales.detail.receipt')} sandbox="allow-modals allow-same-origin" srcdoc={s.receiptHtml} />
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

/** Registra as views de vendas. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SalesScope, SalesView);
  rv(SaleDetailScope, SaleDetailView);
}
