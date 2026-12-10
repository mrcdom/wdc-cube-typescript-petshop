/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Pets: lista em cartões ou em grade, com busca, espécie e porte.
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { t } from 'petshop-frontend-presentation/i18n';
import { PetCardScope, PetListScope } from 'petshop-frontend-presentation/pets';
import { Slot } from '../../../components/slot';
import { Button, DataGrid, PageHeader, Pagination, RadioGroup, Segmented, Select, TextField, type GridColumn } from '../../../components/ui';

const ALL = '*';

const columns = (): GridColumn<PetCardScope>[] => [
  {
    id: 'photo',
    header: '',
    width: '56px',
    cell: (p) => <img class="pet-thumb" src={p.photoUrl} alt="" loading="lazy" />,
  },
  { id: 'name', header: t('pets.list.columns.name'), width: 'minmax(140px, 1fr)', cell: (p) => <strong>{p.name}</strong> },
  { id: 'kind', header: t('pets.list.columns.kind'), width: 'minmax(180px, 2fr)', cell: (p) => <span>{p.kindLabel}</span> },
  { id: 'detail', header: t('pets.list.columns.detail'), width: 'minmax(140px, 1fr)', cell: (p) => <span>{p.detailLabel}</span> },
  { id: 'size', header: t('pets.list.columns.size'), width: '110px', cell: (p) => p.sizeLabel },
  { id: 'owner', header: t('pets.list.columns.owner'), width: 'minmax(180px, 2fr)', cell: (p) => <span>{p.customerName}</span> },
];

/** Lista de pets. */
export function PetListView(props: ViewProps<PetListScope>): Element {
  const s = props.scope;
  const pagination = () => <Pagination page={s.page} pageSize={s.pageSize} total={s.total} onPage={(page) => void s.onPage(page)} />;
  return (
    <div class={['page-fill', s.view === 'grade' && 'pets-grid-mode']}>
      <PageHeader
        title={t('pets.title')}
        subtitle={s.countLabel}
        actions={
          <>
            <Segmented
              ariaLabel={t('pets.list.viewAria')}
              options={[
                { value: 'cartoes', label: t('pets.list.cards') },
                { value: 'grade', label: t('pets.list.grid') },
              ]}
              value={s.view}
              onChange={(value) => void s.onView(value as PetListScope['view'])}
            />
            <Show when={s.canCreate}>
              <Button variant="primary" onClick={() => void s.onNew()}>
                {t('pets.list.newPet')}
              </Button>
            </Show>
          </>
        }
      />
      <div class="toolbar">
        <TextField
          class="toolbar-search"
          type="search"
          placeholder={t('pets.list.searchPlaceholder')}
          value={s.searchText}
          onInput={s.onSyncSearch}
          onEnter={() => void s.onSearch()}
        />
        <Select
          ariaLabel={t('pets.list.speciesAria')}
          options={s.speciesOptions.map((o) => ({ value: o.code ?? ALL, label: o.label }))}
          value={s.species ?? ALL}
          onChange={(value) => void s.onSpecies(value === ALL ? undefined : (value as PetListScope['species']))}
        />
        <RadioGroup
          label={t('pets.list.size')}
          options={s.sizeOptions.map((o) => ({ value: o.code ?? ALL, label: o.label }))}
          value={s.size ?? ALL}
          onChange={(value) => void s.onSize(value === ALL ? undefined : (value as PetListScope['size']))}
        />
        <Button disabled={!s.filtered} onClick={() => void s.onClearFilters()}>
          {t('pets.list.clear')}
        </Button>
      </div>
      <Show
        when={s.view === 'grade'}
        fallback={
          <div class="pets-cards-page">
            <Show when={s.error}>
              <p class="form-error">
                {s.error}{' '}
                <Button size="sm" onClick={() => void s.onRetry()}>
                  {t('pets.retry')}
                </Button>
              </p>
            </Show>
            <Show when={!s.loading && !s.error && s.pets.length === 0}>
              <p class="muted">{s.filtered ? t('pets.list.emptyFiltered') : t('pets.list.empty')}</p>
            </Show>
            <div class={['pet-cards', s.loading && 'grid-loading']}>
              <For each={s.pets}>{(pet) => <Slot scope={pet} />}</For>
            </div>
            <div class="card pets-pagination">{pagination()}</div>
          </div>
        }
      >
        <DataGrid
          ariaLabel={t('pets.list.gridAria')}
          columns={columns()}
          rows={s.pets}
          onRowClick={(pet) => void pet.onOpen()}
          loading={s.loading}
          error={s.error}
          onRetry={() => void s.onRetry()}
          empty={t('pets.list.gridEmpty')}
          footer={pagination()}
        />
      </Show>
    </div>
  );
}

/** Registra as views de pets. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(PetListScope, PetListView);
}
