/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { formatCnpj, formatPhone } from 'petshop-frontend-presentation/domain';
import { t } from 'petshop-frontend-presentation/i18n';
import { SupplierDetailScope, type ContactField, type ContactRow } from 'petshop-frontend-presentation/suppliers';
import { Badge, Button, Card, DataGrid, Fieldset, PageHeader, TextField, type GridColumn } from '../../../../components/ui';
import { columns } from './helpers';

type OrderRow = SupplierDetailScope['orders'][number];

const ORDER_TONES = { rascunho: 'neutral', enviado: 'warn', recebido: 'ok' } as const;

/** Ficha do fornecedor. */
export function SupplierDetailView(props: ViewProps<SupplierDetailScope>): Element {
  const s = props.scope;
  const editContact = (row: ContactRow, field: ContactField) => (event: Event) =>
    void s.onEditContact(row.key, field, (event.currentTarget as HTMLInputElement).value);
  const orderColumns: GridColumn<OrderRow>[] = [
    { id: 'number', header: t('suppliers.detail.colOrder'), width: '120px', cell: (o) => o.number },
    { id: 'date', header: t('suppliers.detail.colDate'), width: '120px', cell: (o) => o.date },
    {
      id: 'status',
      header: t('suppliers.detail.colStatus'),
      width: '120px',
      cell: (o) => <Badge tone={ORDER_TONES[o.status] ?? 'neutral'}>{o.statusLabel}</Badge>,
    },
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
                <TextField
                  class="span-8"
                  label={t('suppliers.detail.cnpj')}
                  value={formatCnpj(s.cnpj)}
                  onInput={s.onSyncCnpj}
                  error={s.cnpjError ?? undefined}
                />
                <TextField
                  class="span-4"
                  label={t('suppliers.detail.leadDays')}
                  value={s.leadDaysText}
                  onInput={s.onSyncLead}
                  error={s.leadError ?? undefined}
                />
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
