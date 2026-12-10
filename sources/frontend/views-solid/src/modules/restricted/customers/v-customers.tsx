/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tutores: lista paginada no servidor, ficha com abas (dados, pets, histórico), novo tutor e exclusão.
 */
import { For, Match, Show, Switch, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import {
  CustomerDeleteScope,
  CustomerDetailScope,
  CustomerEventScope,
  CustomerFormScope,
  CustomerHistoryTabScope,
  CustomerListScope,
  CustomerNewScope,
  CustomerPetsTabScope,
  CustomerRowScope,
} from 'petshop-frontend-presentation/customers';
import { formatCpf, formatPhone } from 'petshop-frontend-presentation/domain';
import { t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../components/slot';
import { Badge, Button, Checkbox, DataGrid, Fieldset, PageHeader, Pagination, Select, TabBar, TextField, type GridColumn, type Tone } from '../../../components/ui';
import './customers.css';

const SITUATION_TONES: Record<string, Tone> = { ativo: 'ok', inativo: 'neutral', devedor: 'danger' };

const columns = (): GridColumn<CustomerRowScope>[] => [
  { id: 'nome', header: t('customers.columns.name'), sortable: true, width: 'minmax(200px, 2fr)', cell: (r) => <span>{r.name}</span> },
  { id: 'cpf', header: t('customers.columns.cpf'), sortable: true, width: '140px', cell: (r) => r.cpfLabel },
  { id: 'telefone', header: t('customers.columns.phone'), width: '150px', cell: (r) => r.phoneLabel },
  { id: 'email', header: t('customers.columns.email'), width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.email}</span> },
  { id: 'unidade', header: t('customers.columns.unit'), sortable: true, width: '140px', cell: (r) => r.unitName },
  { id: 'pets', header: t('customers.columns.pets'), sortable: true, align: 'right', width: '80px', cell: (r) => r.petCount },
  {
    id: 'situacao',
    header: t('customers.columns.situation'),
    sortable: true,
    width: '110px',
    cell: (r) => <strong class={`situation-${r.situation}`}>{r.situationLabel}</strong>,
  },
  {
    id: 'saldo',
    header: t('customers.columns.balance'),
    sortable: true,
    align: 'right',
    width: '120px',
    cell: (r) => <span class={r.balance < 0 ? 'tone-danger' : undefined}>{r.balance === 0 ? '—' : r.balanceLabel}</span>,
  },
];

/** Lista de tutores. */
export function CustomerListView(props: ViewProps<CustomerListScope>): Element {
  const s = props.scope;
  const statusOptions = () => s.statusOptions.map((option) => ({ value: option.code ?? '*', label: option.label }));
  return (
    <div class="page-fill">
      <PageHeader
        title={t('customers.title')}
        subtitle={s.countLabel}
        actions={
          <Show when={s.canCreate}>
            <Button variant="primary" onClick={() => void s.onNew()}>
              {t('customers.list.new')}
            </Button>
          </Show>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder={t('customers.list.searchPlaceholder')}
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Select
          ariaLabel={t('customers.list.statusAria')}
          options={statusOptions()}
          value={s.status ?? '*'}
          onChange={(value) => void s.onStatus((value === '*' ? undefined : value) as CustomerListScope['status'])}
        />
        <Button disabled={!s.filtered} onClick={() => void s.onClearFilters()}>
          {t('customers.list.clearFilters')}
        </Button>
        <span class="toolbar-note">{t('customers.list.rowHint')}</span>
      </div>
      <DataGrid
        ariaLabel={t('customers.list.gridAria')}
        columns={columns()}
        rows={s.rows}
        sort={s.sort}
        onSort={(sort) => void s.onQuery({ sort, page: 1 })}
        onRowClick={(row) => void row.onOpen()}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={s.filtered ? t('customers.list.emptyFiltered') : t('customers.list.empty')}
        footer={<Pagination page={s.page} pageSize={s.pageSize} total={s.total} onPage={(page) => void s.onQuery({ sort: s.sort, page })} />}
      />
    </div>
  );
}

/** Formulário do tutor (ficha e novo). */
export function CustomerFormView(props: ViewProps<CustomerFormScope>): Element {
  const s = props.scope;
  const units = () => s.units.map((unit) => ({ value: String(unit.id), label: unit.label }));
  return (
    <form
      class="stack customer-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!s.readOnly) void s.onSave();
      }}
    >
      <Fieldset legend={t('customers.form.identification')}>
        <div class="form-grid">
          <TextField class="span-6" label={t('customers.form.fullName')} value={s.name} onInput={s.onSyncName} readOnly={s.readOnly} error={s.nameError} />
          <TextField class="span-3" label={t('customers.form.cpf')} value={formatCpf(s.cpf)} onInput={s.onSyncCpf} readOnly={s.readOnly} error={s.cpfError} />
          <TextField class="span-3" label={t('customers.form.email')} type="email" value={s.email} onInput={s.onSyncEmail} readOnly={s.readOnly} error={s.emailError} />
          <TextField class="span-3" label={t('customers.form.phone')} type="tel" value={formatPhone(s.phone)} onInput={s.onSyncPhone} readOnly={s.readOnly} error={s.phoneError} />
          <TextField class="span-3" label={t('customers.form.phone2')} type="tel" value={formatPhone(s.phone2)} onInput={s.onSyncPhone2} readOnly={s.readOnly} error={s.phone2Error} />
        </div>
      </Fieldset>
      <Show when={s.address}>
        {(address) => (
          <Fieldset legend={t('customers.form.address')}>
            <Slot scope={address()} />
          </Fieldset>
        )}
      </Show>
      <Fieldset legend={t('customers.form.relationship')}>
        <div class="form-grid">
          <Select class="span-4" label={t('customers.form.unit')} options={units()} value={String(s.unitId)} onChange={(value) => s.onSyncUnit(Number(value))} disabled={s.readOnly} />
          <div class="span-8">
            <Slot scope={s.referrer} />
          </div>
          <Checkbox class="span-12" label={t('customers.form.marketing')} checked={s.marketing} onChange={s.onSyncMarketing} disabled={s.readOnly} />
        </div>
      </Fieldset>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <Show when={!s.readOnly}>
        <div class="form-actions">
          <Button disabled={s.saving} onClick={() => void s.onCancel()}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={s.saving || !s.dirty}>
            {s.saving ? t('customers.saving') : t('common.save')}
          </Button>
        </div>
      </Show>
    </form>
  );
}

/** Novo tutor (diálogo; o quadro é da raiz). */
export function CustomerNewView(props: ViewProps<CustomerNewScope>): Element {
  return <Slot scope={props.scope.form} />;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .filter((_, index, all) => index === 0 || index === all.length - 1)
    .join('')
    .toUpperCase();
}

/** Ficha do tutor. */
export function CustomerDetailView(props: ViewProps<CustomerDetailScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={!s.child}>
        <header class="card customer-head">
          <span class="customer-avatar" aria-hidden="true">
            {initials(s.name)}
          </span>
          <div class="customer-head-text">
            <div class="row">
              <h1 class="page-title">{s.loading && !s.name ? t('customers.loading') : s.name}</h1>
              <Show when={s.situation}>
                <Badge tone={SITUATION_TONES[s.situation!] ?? 'neutral'}>{s.situationLabel}</Badge>
              </Show>
              <Show when={s.marketing}>
                <Badge tone="info">{t('customers.detail.acceptsOffers')}</Badge>
              </Show>
              <Show when={s.balance < 0}>
                <Badge tone="danger">{t('customers.detail.balance', { amount: s.balanceLabel })}</Badge>
              </Show>
            </div>
            <p class="page-subtitle">{[s.subtitle, s.email].filter(Boolean).join(' · ')}</p>
          </div>
          <div class="page-actions">
            <Button onClick={() => void s.onBack()}>{t('customers.detail.back')}</Button>
            <Show when={s.canDelete}>
              <Button variant="danger" onClick={() => void s.onDelete()}>
                {t('customers.detail.delete')}
              </Button>
            </Show>
          </div>
        </header>
      </Show>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('customers.retry')}
          </Button>
        </p>
      </Show>
      <Show
        when={s.child}
        fallback={
          <>
            <TabBar
              ariaLabel={t('customers.detail.tabsAria')}
              tabs={s.tabs.map((tab) => ({ value: tab.code, label: tab.label }))}
              value={s.tab}
              onChange={(value) => void s.onSelectTab(value as CustomerDetailScope['tab'])}
            />
            <Slot scope={s.tabBody} />
          </>
        }
      >
        {(child) => <Slot scope={child()} />}
      </Show>
    </div>
  );
}

/** Aba Pets do tutor. */
export function CustomerPetsTabView(props: ViewProps<CustomerPetsTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="row">
        <strong>{s.countLabel}</strong>
        <div class="spacer" />
        <Show when={s.canCreate}>
          <Button variant="primary" size="sm" onClick={() => void s.onNew()}>
            {t('customers.petsTab.newPet')}
          </Button>
        </Show>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('customers.retry')}
          </Button>
        </p>
      </Show>
      <div class="pet-cards">
        <For each={s.pets}>{(pet) => <Slot scope={pet} />}</For>
      </div>
    </div>
  );
}

const eventColumns = (): GridColumn<CustomerEventScope>[] => [
  { id: 'data', header: t('customers.history.columns.date'), width: '150px', cell: (e) => e.whenLabel },
  {
    id: 'tipo',
    header: t('customers.history.columns.kind'),
    width: '120px',
    cell: (e) => <strong class={e.kind === 'compra' ? 'tone-info' : 'tone-ok'}>{e.kindLabel}</strong>,
  },
  { id: 'descricao', header: t('customers.history.columns.description'), width: 'minmax(240px, 3fr)', cell: (e) => <span>{e.description}</span> },
  { id: 'situacao', header: t('customers.history.columns.situation'), width: '120px', cell: (e) => e.statusLabel },
  { id: 'valor', header: t('customers.history.columns.amount'), align: 'right', width: '120px', cell: (e) => e.amountLabel },
];

/** Aba Histórico do tutor. */
export function CustomerHistoryTabView(props: ViewProps<CustomerHistoryTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="kpis">
        <div class="kpi">
          <strong>{s.spentLabel || '—'}</strong>
          <span>{t('customers.history.spent')}</span>
        </div>
        <div class="kpi">
          <strong>{s.visitCount}</strong>
          <span>{t('customers.history.visits')}</span>
        </div>
        <div class="kpi">
          <strong>{s.lastVisitLabel || '—'}</strong>
          <span>{t('customers.history.lastVisit')}</span>
        </div>
      </div>
      <DataGrid
        ariaLabel={t('customers.history.gridAria')}
        class="history-grid"
        columns={eventColumns()}
        rows={s.events}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={t('customers.history.empty')}
      />
    </div>
  );
}

/** Confirmação de exclusão (diálogo). */
export function CustomerDeleteView(props: ViewProps<CustomerDeleteScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Switch>
        <Match when={s.allowed}>
          <p>{s.question}</p>
        </Match>
        <Match when={!s.allowed}>
          <p class="muted">{t('customers.delete.notAllowed')}</p>
        </Match>
      </Switch>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <div class="form-actions">
        <Button disabled={s.deleting} onClick={() => void s.onClose()}>
          {t('common.cancel')}
        </Button>
        <Button variant="danger" disabled={!s.allowed || s.deleting} onClick={() => void s.onConfirm()}>
          {s.deleting ? t('customers.delete.deleting') : t('customers.delete.confirm')}
        </Button>
      </div>
    </div>
  );
}

/** Registra as views de tutores. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CustomerListScope, CustomerListView);
  rv(CustomerFormScope, CustomerFormView);
  rv(CustomerNewScope, CustomerNewView);
  rv(CustomerDetailScope, CustomerDetailView);
  rv(CustomerPetsTabScope, CustomerPetsTabView);
  rv(CustomerHistoryTabScope, CustomerHistoryTabView);
  rv(CustomerDeleteScope, CustomerDeleteView);
}
