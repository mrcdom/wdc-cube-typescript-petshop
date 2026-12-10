/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { SupplierOrderScope, type OrderItem } from 'petshop-frontend-presentation/suppliers';
import { Slot } from '../../../../components/slot';
import { Badge, Button, DataGrid, TextField, type GridColumn } from '../../../../components/ui';
import { columns } from './helpers';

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
          <button
            type="button"
            class="icon-btn"
            aria-label={t('suppliers.order.remove', { name: i.productName })}
            onClick={() => void s.onRemoveItem(i.productId)}
          >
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
          <TextField
            class="order-add-qty"
            label={t('suppliers.order.quantity')}
            value={s.quantityText}
            onInput={s.onSyncQuantity}
            onEnter={() => s.canAdd && void s.onAddItem()}
          />
          <Button variant="secondary" disabled={!s.canAdd} onClick={() => void s.onAddItem()}>
            {t('suppliers.order.add')}
          </Button>
        </div>
      </Show>
      <DataGrid
        class="order-grid"
        ariaLabel={t('suppliers.order.itemsGrid')}
        columns={columns}
        rows={s.items}
        loading={s.loading}
        empty={t('suppliers.order.noItems')}
      />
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
