/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Fornecedores: lista paginada, ficha (dados, contatos, pedidos) e o pedido de compra (diálogo).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { formatCnpj, formatPhone } from 'petshop-presentation/domain';
import { SupplierDetailScope, SupplierListScope, SupplierOrderScope, type ContactField, type ContactRow, type OrderItem } from 'petshop-presentation/suppliers';
import { Slot } from '../../../components/slot';
import { Badge, Button, Card, DataGrid, Fieldset, PageHeader, Pagination, TextField, type GridColumn } from '../../../components/ui';
import './suppliers.css';

type SupplierRow = SupplierListScope['rows'][number];
type OrderRow = SupplierDetailScope['orders'][number];

const COLUMNS: GridColumn<SupplierRow>[] = [
  { id: 'name', header: 'Fornecedor', width: 'minmax(220px, 2fr)', cell: (r) => <span>{r.name}</span> },
  { id: 'cnpj', header: 'CNPJ', width: '170px', cell: (r) => r.cnpj },
  { id: 'contact', header: 'Contato', width: 'minmax(140px, 1fr)', cell: (r) => <span>{r.contact}</span> },
  { id: 'phone', header: 'Telefone', width: '150px', cell: (r) => r.phone },
  { id: 'lead', header: 'Prazo', align: 'right', width: '90px', cell: (r) => r.leadLabel },
  { id: 'products', header: 'Produtos', align: 'right', width: '100px', cell: (r) => r.productCount },
  {
    id: 'open',
    header: 'Em aberto',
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
        title="Fornecedores"
        subtitle={s.totalLabel}
        actions={
          <Button variant="primary" onClick={() => void s.onNew()}>
            Novo fornecedor
          </Button>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder="Buscar por nome, CNPJ ou contato (Enter)"
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Button onClick={() => void s.onSearch()}>Buscar</Button>
        <Show when={s.search}>
          <Button variant="ghost" onClick={() => void s.onClearSearch()}>
            Limpar busca
          </Button>
        </Show>
      </div>
      <DataGrid
        ariaLabel="Fornecedores"
        columns={COLUMNS}
        rows={s.rows}
        onRowClick={(row) => void s.onOpen(row.id)}
        loading={s.loading}
        error={s.error}
        empty={s.search ? 'Nenhum fornecedor com essa busca.' : 'Nenhum fornecedor.'}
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
    { id: 'number', header: 'Pedido', width: '120px', cell: (o) => o.number },
    { id: 'date', header: 'Data', width: '120px', cell: (o) => o.date },
    { id: 'status', header: 'Situação', width: '120px', cell: (o) => <Badge tone={ORDER_TONES[o.status] ?? 'neutral'}>{o.statusLabel}</Badge> },
    { id: 'items', header: 'Itens', align: 'right', width: '80px', cell: (o) => o.itemCount },
    { id: 'total', header: 'Total', align: 'right', width: 'minmax(120px, 1fr)', cell: (o) => o.totalText },
  ];
  return (
    <div class="stack supplier-detail">
      <PageHeader
        title={s.heading}
        subtitle={s.loading ? 'Carregando…' : s.summary}
        actions={
          <>
            <Button onClick={() => void s.onBack()}>Voltar à lista</Button>
            <Show when={s.canDelete}>
              <Button variant="danger" onClick={() => void s.onDelete()}>
                Excluir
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
        <Card title="Dados">
          <div class="stack">
            <Fieldset legend="Empresa">
              <div class="form-grid">
                <TextField class="span-12" label="Nome" value={s.name} onInput={s.onSyncName} error={s.nameError ?? undefined} />
                <TextField class="span-8" label="CNPJ" value={formatCnpj(s.cnpj)} onInput={s.onSyncCnpj} error={s.cnpjError ?? undefined} />
                <TextField class="span-4" label="Prazo (dias)" value={s.leadDaysText} onInput={s.onSyncLead} error={s.leadError ?? undefined} />
              </div>
            </Fieldset>
            <Fieldset legend="Contatos">
              <div class="contacts">
                <div class="contacts-head">
                  <span>Nome</span>
                  <span>Telefone</span>
                  <span>E-mail</span>
                  <span />
                </div>
                <For each={s.contacts} fallback={<p class="muted">Nenhum contato.</p>}>
                  {(row) => (
                    <div class="contacts-row">
                      <input class="input" aria-label="Nome do contato" value={row.name} onChange={editContact(row, 'name')} />
                      <input class="input" aria-label="Telefone" value={formatPhone(row.phone)} onChange={editContact(row, 'phone')} />
                      <input class="input" aria-label="E-mail" value={row.email} onChange={editContact(row, 'email')} />
                      <button type="button" class="icon-btn" aria-label="Remover contato" onClick={() => void s.onRemoveContact(row.key)}>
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
                    + Contato
                  </Button>
                </div>
              </div>
            </Fieldset>
            <div class="form-actions">
              <Button disabled={!s.dirty || s.saving} onClick={() => void s.onDiscard()}>
                Descartar
              </Button>
              <Button variant="primary" disabled={!s.canSave} onClick={() => void s.onSave()}>
                {s.saving ? 'Salvando…' : 'Salvar'}
              </Button>
            </div>
          </div>
        </Card>
        <Show when={!s.isNew}>
          <Card
            title="Pedidos de compra"
            actions={
              <Button size="sm" variant="primary" onClick={() => void s.onNewOrder()}>
                Novo pedido
              </Button>
            }
          >
            <DataGrid
              class="orders-grid"
              ariaLabel="Pedidos"
              columns={orderColumns}
              rows={s.orders}
              loading={s.ordersLoading}
              onRowClick={(order) => void s.onOpenOrder(order.id)}
              empty="Nenhum pedido."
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
    { id: 'sku', header: 'SKU', width: '110px', cell: (i) => i.sku },
    { id: 'name', header: 'Produto', width: 'minmax(200px, 3fr)', cell: (i) => <span>{i.productName}</span> },
    {
      id: 'qty',
      header: 'Qtd.',
      align: 'right',
      width: '110px',
      cell: (i) => (
        <Show when={s.editable} fallback={i.quantity}>
          <input
            class="input qty-input"
            type="number"
            min="0"
            aria-label={`Quantidade de ${i.productName}`}
            value={i.quantity}
            onChange={(event) => void s.onSetQuantity(i.productId, Number(event.currentTarget.value))}
          />
        </Show>
      ),
    },
    {
      id: 'cost',
      header: 'Custo',
      align: 'right',
      width: '110px',
      cell: (i) => (i.cost / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    },
    {
      id: 'remove',
      header: '',
      width: '48px',
      cell: (i) => (
        <Show when={s.editable}>
          <button type="button" class="icon-btn" aria-label={`Remover ${i.productName}`} onClick={() => void s.onRemoveItem(i.productId)}>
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
          <TextField class="order-add-qty" label="Quantidade" value={s.quantityText} onInput={s.onSyncQuantity} onEnter={() => s.canAdd && void s.onAddItem()} />
          <Button variant="secondary" disabled={!s.canAdd} onClick={() => void s.onAddItem()}>
            Adicionar
          </Button>
        </div>
      </Show>
      <DataGrid class="order-grid" ariaLabel="Itens do pedido" columns={columns} rows={s.items} loading={s.loading} empty="Nenhum item." />
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <div class="form-actions">
        <span class="order-total">{s.totalLabel}</span>
        <div class="spacer" />
        <Button onClick={() => void s.onClose()}>Fechar</Button>
        <Show when={s.status === 'rascunho'}>
          <Button disabled={!s.canSave} onClick={() => void s.onSave()}>
            Gravar rascunho
          </Button>
          <Button variant="primary" disabled={!s.canSend} onClick={() => void s.onSend()}>
            Enviar ao fornecedor
          </Button>
        </Show>
        <Show when={s.canReceive}>
          <Button variant="primary" onClick={() => void s.onReceive()}>
            Receber mercadoria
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
