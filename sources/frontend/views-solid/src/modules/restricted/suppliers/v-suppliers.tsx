/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Fornecedores: lista paginada, ficha (dados, contatos, pedidos) e o pedido de compra (diálogo).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { formatCnpj, formatPhone } from 'petshop-frontend-presentation/domain';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { SupplierDetailScope, SupplierListScope, SupplierOrderScope, type ContactField, type ContactRow, type OrderItem } from 'petshop-frontend-presentation/suppliers';
import { Slot } from '../../../components/slot';
import { Badge, Button, Card, DataGrid, Fieldset, PageHeader, Pagination, TextField, type GridColumn } from '../../../components/ui';
import './suppliers.css';

type SupplierRow = SupplierListScope['rows'][number];
type OrderRow = SupplierDetailScope['orders'][number];

const columns = (): GridColumn<SupplierRow>[] => [
  { id: 'name', header: t('suppliers.list.colSupplier'), width: 'minmax(220px, 2fr)', cell: (r) => <span>{r.name}</span> },
  { id: 'cnpj', header: t('suppliers.list.colCnpj'), width: '170px', cell: (r) => r.cnpj },
  { id: 'contact', header: t('suppliers.list.colContact'), width: 'minmax(140px, 1fr)', cell: (r) => <span>{r.contact}</span> },
  { id: 'phone', header: t('suppliers.list.colPhone'), width: '150px', cell: (r) => r.phone },
  { id: 'lead', header: t('suppliers.list.colLead'), align: 'right', width: '90px', cell: (r) => r.leadLabel },
  { id: 'products', header: t('suppliers.list.colProducts'), align: 'right', width: '100px', cell: (r) => r.productCount },
  {
    id: 'open',
    header: t('suppliers.list.colOpen'),
    align: 'right',
    width: '110px',
    cell: (r) => <span class={r.openOrders > 0 ? 'tone-warn' : undefined}>{r.openOrders}</span>,
  },
];

/** Lista de fornecedores. */
export function SupplierListView(props: ViewProps<SupplierListScope>): Element {
  const s = props.scope;
  const page = () => s.query.pageIndex + 1;
  return (
    <div class="page-fill">
      <PageHeader
        title={t('suppliers.title')}
        subtitle={s.totalLabel}
        actions={
          <Button variant="primary" onClick={() => void s.onNew()}>
            {t('suppliers.newSupplier')}
          </Button>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder={t('suppliers.list.searchPlaceholder')}
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Button onClick={() => void s.onSearch()}>{t('suppliers.list.search')}</Button>
        <Show when={s.search}>
          <Button variant="ghost" onClick={() => void s.onClearSearch()}>
            {t('suppliers.list.clearSearch')}
          </Button>
        </Show>
      </div>
      <DataGrid
        ariaLabel={t('suppliers.title')}
        columns={columns()}
        rows={s.rows}
        onRowClick={(row) => void s.onOpen(row.id)}
        loading={s.loading}
        error={s.error}
        empty={s.search ? t('suppliers.list.emptySearch') : t('suppliers.list.empty')}
        footer={
          <Pagination page={page()} pageSize={s.query.pageSize} total={s.total} onPage={(p) => void s.onQuery({ ...s.query, pageIndex: p - 1 })} />
        }
      />
    </div>
  );
}

const ORDER_TONES = { rascunho: 'neutral', enviado: 'warn', recebido: 'ok' } as const;

/** Ficha do fornecedor. */
export function SupplierDetailView(props: ViewProps<SupplierDetailScope>): Element {
  const s = props.scope;
  const editContact = (row: ContactRow, field: ContactField) => (event: Event) =>
    void s.onEditContact(row.key, field, (event.currentTarget as HTMLInputElement).value);
  const orderColumns: GridColumn<OrderRow>[] = [
    { id: 'number', header: t('suppliers.detail.colOrder'), width: '120px', cell: (o) => o.number },
    { id: 'date', header: t('suppliers.detail.colDate'), width: '120px', cell: (o) => o.date },
    { id: 'status', header: t('suppliers.detail.colStatus'), width: '120px', cell: (o) => <Badge tone={ORDER_TONES[o.status] ?? 'neutral'}>{o.statusLabel}</Badge> },
    { id: 'items', header: t('suppliers.detail.colItems'), align: 'right', width: '80px', cell: (o) => o.itemCount },
    { id: 'total', header: t('suppliers.detail.colTotal'), align: 'right', width: 'minmax(120px, 1fr)', cell: (o) => o.totalText },
  ];
  return (
    <div class="stack supplier-detail">
      <PageHeader
        title={s.heading}
        subtitle={s.loading ? t('suppliers.detail.loading') : s.summary}
        actions={
          <>
            <Button onClick={() => void s.onBack()}>{t('suppliers.detail.back')}</Button>
            <Show when={s.canDelete}>
              <Button variant="danger" onClick={() => void s.onDelete()}>
                {t('suppliers.detail.delete')}
              </Button>
            </Show>
          </>
        }
      />
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <div class="supplier-columns">
        <Card title={t('suppliers.detail.data')}>
          <div class="stack">
            <Fieldset legend={t('suppliers.detail.company')}>
              <div class="form-grid">
                <TextField class="span-12" label={t('suppliers.detail.name')} value={s.name} onInput={s.onSyncName} error={s.nameError ?? undefined} />
                <TextField class="span-8" label={t('suppliers.detail.cnpj')} value={formatCnpj(s.cnpj)} onInput={s.onSyncCnpj} error={s.cnpjError ?? undefined} />
                <TextField class="span-4" label={t('suppliers.detail.leadDays')} value={s.leadDaysText} onInput={s.onSyncLead} error={s.leadError ?? undefined} />
              </div>
            </Fieldset>
            <Fieldset legend={t('suppliers.detail.contacts')}>
              <div class="contacts">
                <div class="contacts-head">
                  <span>{t('suppliers.detail.name')}</span>
                  <span>{t('suppliers.detail.phone')}</span>
                  <span>{t('suppliers.detail.email')}</span>
                  <span />
                </div>
                <For each={s.contacts} fallback={<p class="muted">{t('suppliers.detail.noContacts')}</p>}>
                  {(row) => (
                    <div class="contacts-row">
                      <input class="input" aria-label={t('suppliers.detail.contactName')} value={row.name} onChange={editContact(row, 'name')} />
                      <input class="input" aria-label={t('suppliers.detail.phone')} value={formatPhone(row.phone)} onChange={editContact(row, 'phone')} />
                      <input class="input" aria-label={t('suppliers.detail.email')} value={row.email} onChange={editContact(row, 'email')} />
                      <button type="button" class="icon-btn" aria-label={t('suppliers.detail.removeContact')} onClick={() => void s.onRemoveContact(row.key)}>
                        ✕
                      </button>
                    </div>
                  )}
                </For>
                <Show when={s.submitted && s.contactsError}>
                  <span class="field-error">{s.contactsError}</span>
                </Show>
                <div>
                  <Button size="sm" variant="ghost" onClick={() => void s.onAddContact()}>
                    {t('suppliers.detail.addContact')}
                  </Button>
                </div>
              </div>
            </Fieldset>
            <div class="form-actions">
              <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
                {t('suppliers.detail.discard')}
              </Button>
              <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
                {s.saving ? t('suppliers.detail.saving') : t('suppliers.detail.save')}
              </Button>
            </div>
          </div>
        </Card>
        <Show when={!s.isNew}>
          <Card
            title={t('suppliers.detail.orders')}
            actions={
              <Button size="sm" variant="primary" onClick={() => void s.onNewOrder()}>
                {t('suppliers.detail.newOrder')}
              </Button>
            }
          >
            <DataGrid
              class="orders-grid"
              ariaLabel={t('suppliers.detail.ordersGrid')}
              columns={orderColumns}
              rows={s.orders}
              loading={s.ordersLoading}
              onRowClick={(order) => void s.onOpenOrder(order.id)}
              empty={t('suppliers.detail.noOrders')}
            />
          </Card>
        </Show>
      </div>
    </div>
  );
}

/** Pedido de compra (diálogo). */
export function SupplierOrderView(props: ViewProps<SupplierOrderScope>): Element {
  const s = props.scope;
  const columns: GridColumn<OrderItem>[] = [
    { id: 'sku', header: t('suppliers.order.colSku'), width: '110px', cell: (i) => i.sku },
    { id: 'name', header: t('suppliers.order.colProduct'), width: 'minmax(200px, 3fr)', cell: (i) => <span>{i.productName}</span> },
    {
      id: 'qty',
      header: t('suppliers.order.colQty'),
      align: 'right',
      width: '110px',
      cell: (i) => (
        <Show when={s.editable} fallback={i.quantity}>
          <input
            class="input qty-input"
            type="number"
            min="0"
            aria-label={t('suppliers.order.quantityOf', { name: i.productName })}
            value={i.quantity}
            onChange={(event) => void s.onSetQuantity(i.productId, Number(event.currentTarget.value))}
          />
        </Show>
      ),
    },
    {
      id: 'cost',
      header: t('suppliers.order.colCost'),
      align: 'right',
      width: '110px',
      cell: (i) => I18n.INSTANCE.money(i.cost),
    },
    {
      id: 'remove',
      header: '',
      width: '48px',
      cell: (i) => (
        <Show when={s.editable}>
          <button type="button" class="icon-btn" aria-label={t('suppliers.order.remove', { name: i.productName })} onClick={() => void s.onRemoveItem(i.productId)}>
            ✕
          </button>
        </Show>
      ),
    },
  ];
  return (
    <div class="stack">
      <div class="row">
        <strong>{s.number}</strong>
        <Badge tone={s.status === 'recebido' ? 'ok' : s.status === 'enviado' ? 'warn' : 'neutral'}>{s.statusLabel}</Badge>
        <span class="muted">{[s.supplierName, s.unitName, s.createdAt].filter(Boolean).join(' · ')}</span>
      </div>
      <Show when={s.editable}>
        <div class="order-add">
          <div class="order-add-picker">
            <Slot scope={s.picker} />
          </div>
          <TextField class="order-add-qty" label={t('suppliers.order.quantity')} value={s.quantityText} onInput={s.onSyncQuantity} onEnter={() => s.canAdd && void s.onAddItem()} />
          <Button variant="secondary" disabled={!s.canAdd} onClick={() => void s.onAddItem()}>
            {t('suppliers.order.add')}
          </Button>
        </div>
      </Show>
      <DataGrid class="order-grid" ariaLabel={t('suppliers.order.itemsGrid')} columns={columns} rows={s.items} loading={s.loading} empty={t('suppliers.order.noItems')} />
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <div class="form-actions">
        <span class="order-total">{s.totalLabel}</span>
        <div class="spacer" />
        <Button onClick={() => void s.onClose()}>{t('suppliers.order.close')}</Button>
        <Show when={s.status === 'rascunho'}>
          <Button disabled={!s.canSave} onClick={() => void s.onSave()}>
            {t('suppliers.order.saveDraft')}
          </Button>
          <Button variant="primary" disabled={!s.canSend} onClick={() => void s.onSend()}>
            {t('suppliers.order.send')}
          </Button>
        </Show>
        <Show when={s.canReceive}>
          <Button variant="primary" onClick={() => void s.onReceive()}>
            {t('suppliers.order.receive')}
          </Button>
        </Show>
      </div>
    </div>
  );
}

/** Registra as views de fornecedores. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SupplierListScope, SupplierListView);
  rv(SupplierDetailScope, SupplierDetailView);
  rv(SupplierOrderScope, SupplierOrderView);
}
