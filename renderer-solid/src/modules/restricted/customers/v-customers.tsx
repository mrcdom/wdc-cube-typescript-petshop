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
} from 'petshop-presentation/customers';
import { formatCpf, formatPhone } from 'petshop-presentation/domain';
import { Slot } from '../../../components/slot';
import { Badge, Button, Checkbox, DataGrid, Fieldset, PageHeader, Pagination, Select, TabBar, TextField, type GridColumn, type Tone } from '../../../components/ui';
import './customers.css';

const SITUATION_TONES: Record<string, Tone> = { ativo: 'ok', inativo: 'neutral', devedor: 'danger' };

const COLUMNS: GridColumn<CustomerRowScope>[] = [
  { id: 'nome', header: 'Nome', sortable: true, width: 'minmax(200px, 2fr)', cell: (r) => <span>{r.name}</span> },
  { id: 'cpf', header: 'CPF', sortable: true, width: '140px', cell: (r) => r.cpfLabel },
  { id: 'telefone', header: 'Telefone', width: '150px', cell: (r) => r.phoneLabel },
  { id: 'email', header: 'E-mail', width: 'minmax(180px, 2fr)', cell: (r) => <span>{r.email}</span> },
  { id: 'unidade', header: 'Unidade', sortable: true, width: '140px', cell: (r) => r.unitName },
  { id: 'pets', header: 'Pets', sortable: true, align: 'right', width: '80px', cell: (r) => r.petCount },
  {
    id: 'situacao',
    header: 'Situação',
    sortable: true,
    width: '110px',
    cell: (r) => <strong class={`situation-${r.situation}`}>{r.situationLabel}</strong>,
  },
  {
    id: 'saldo',
    header: 'Saldo',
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
        title="Tutores"
        subtitle={s.countLabel}
        actions={
          <Show when={s.canCreate}>
            <Button variant="primary" onClick={() => void s.onNew()}>
              Novo tutor
            </Button>
          </Show>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder="Buscar por nome, CPF, e-mail ou telefone (Enter)"
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Select
          ariaLabel="Situação"
          options={statusOptions()}
          value={s.status ?? '*'}
          onChange={(value) => void s.onStatus((value === '*' ? undefined : value) as CustomerListScope['status'])}
        />
        <Button disabled={!s.filtered} onClick={() => void s.onClearFilters()}>
          Limpar filtros
        </Button>
        <span class="toolbar-note">Clique numa linha para abrir a ficha</span>
      </div>
      <DataGrid
        ariaLabel="Tutores"
        columns={COLUMNS}
        rows={s.rows}
        sort={s.sort}
        onSort={(sort) => void s.onQuery({ sort, page: 1 })}
        onRowClick={(row) => void row.onOpen()}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty={s.filtered ? 'Nenhum tutor com esses filtros.' : 'Nenhum tutor cadastrado.'}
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
      <Fieldset legend="Identificação">
        <div class="form-grid">
          <TextField class="span-6" label="Nome completo" value={s.name} onInput={s.onSyncName} readOnly={s.readOnly} error={s.nameError} />
          <TextField class="span-3" label="CPF" value={formatCpf(s.cpf)} onInput={s.onSyncCpf} readOnly={s.readOnly} error={s.cpfError} />
          <TextField class="span-3" label="E-mail" type="email" value={s.email} onInput={s.onSyncEmail} readOnly={s.readOnly} error={s.emailError} />
          <TextField class="span-3" label="Telefone" type="tel" value={formatPhone(s.phone)} onInput={s.onSyncPhone} readOnly={s.readOnly} error={s.phoneError} />
          <TextField class="span-3" label="Outro telefone" type="tel" value={formatPhone(s.phone2)} onInput={s.onSyncPhone2} readOnly={s.readOnly} error={s.phone2Error} />
        </div>
      </Fieldset>
      <Show when={s.address}>
        {(address) => (
          <Fieldset legend="Endereço">
            <Slot scope={address()} />
          </Fieldset>
        )}
      </Show>
      <Fieldset legend="Relacionamento">
        <div class="form-grid">
          <Select class="span-4" label="Unidade" options={units()} value={String(s.unitId)} onChange={(value) => s.onSyncUnit(Number(value))} disabled={s.readOnly} />
          <div class="span-8">
            <Slot scope={s.referrer} />
          </div>
          <Checkbox class="span-12" label="Aceita receber ofertas" checked={s.marketing} onChange={s.onSyncMarketing} disabled={s.readOnly} />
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
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={s.saving || !s.dirty}>
            {s.saving ? 'Salvando…' : 'Salvar'}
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
              <h1 class="page-title">{s.loading && !s.name ? 'Carregando…' : s.name}</h1>
              <Show when={s.situation}>
                <Badge tone={SITUATION_TONES[s.situation!] ?? 'neutral'}>{s.situationLabel}</Badge>
              </Show>
              <Show when={s.marketing}>
                <Badge tone="info">Aceita ofertas</Badge>
              </Show>
              <Show when={s.balance < 0}>
                <Badge tone="danger">Saldo {s.balanceLabel}</Badge>
              </Show>
            </div>
            <p class="page-subtitle">{[s.subtitle, s.email].filter(Boolean).join(' · ')}</p>
          </div>
          <div class="page-actions">
            <Button onClick={() => void s.onBack()}>Voltar à lista</Button>
            <Show when={s.canDelete}>
              <Button variant="danger" onClick={() => void s.onDelete()}>
                Excluir
              </Button>
            </Show>
          </div>
        </header>
      </Show>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <Show
        when={s.child}
        fallback={
          <>
            <TabBar
              ariaLabel="Seções da ficha"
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
            Cadastrar pet
          </Button>
        </Show>
      </div>
      <Show when={s.error}>
        <p class="form-error">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            Tentar de novo
          </Button>
        </p>
      </Show>
      <div class="pet-cards">
        <For each={s.pets}>{(pet) => <Slot scope={pet} />}</For>
      </div>
    </div>
  );
}

const EVENT_COLUMNS: GridColumn<CustomerEventScope>[] = [
  { id: 'data', header: 'Data', width: '150px', cell: (e) => e.whenLabel },
  {
    id: 'tipo',
    header: 'Tipo',
    width: '120px',
    cell: (e) => <strong class={e.kind === 'compra' ? 'tone-info' : 'tone-ok'}>{e.kindLabel}</strong>,
  },
  { id: 'descricao', header: 'Descrição', width: 'minmax(240px, 3fr)', cell: (e) => <span>{e.description}</span> },
  { id: 'situacao', header: 'Situação', width: '120px', cell: (e) => e.statusLabel },
  { id: 'valor', header: 'Valor', align: 'right', width: '120px', cell: (e) => e.amountLabel },
];

/** Aba Histórico do tutor. */
export function CustomerHistoryTabView(props: ViewProps<CustomerHistoryTabScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <div class="kpis">
        <div class="kpi">
          <strong>{s.spentLabel || '—'}</strong>
          <span>em compras pagas</span>
        </div>
        <div class="kpi">
          <strong>{s.visitCount}</strong>
          <span>atendimentos</span>
        </div>
        <div class="kpi">
          <strong>{s.lastVisitLabel || '—'}</strong>
          <span>último atendimento</span>
        </div>
      </div>
      <DataGrid
        ariaLabel="Histórico"
        class="history-grid"
        columns={EVENT_COLUMNS}
        rows={s.events}
        loading={s.loading}
        error={s.error}
        onRetry={() => void s.onRetry()}
        empty="Sem compras nem atendimentos."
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
          <p class="muted">Seu perfil não pode excluir tutores.</p>
        </Match>
      </Switch>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}
        </p>
      </Show>
      <div class="form-actions">
        <Button disabled={s.deleting} onClick={() => void s.onClose()}>
          Cancelar
        </Button>
        <Button variant="danger" disabled={!s.allowed || s.deleting} onClick={() => void s.onConfirm()}>
          {s.deleting ? 'Excluindo…' : 'Excluir'}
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
