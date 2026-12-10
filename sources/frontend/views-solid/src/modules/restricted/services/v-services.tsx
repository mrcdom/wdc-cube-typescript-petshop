/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Serviços: abas por categoria, reajuste percentual, tabela de duração e preços por porte editada célula a
 * célula (duplo clique), com as alterações pendentes destacadas até gravar; e o diálogo de serviço novo.
 */
import { For, Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import { formatMoney } from 'petshop-frontend-presentation/domain';
import { formatMinutes, ServiceNewScope, ServicesScope, type ServiceField, type ServiceGridRow } from 'petshop-frontend-presentation/services';
import { Button, DataGrid, EditCell, PageHeader, Select, TabBar, TextField, type GridColumn } from '../../../components/ui';
import './services.css';

const reais = (value: number) => formatMoney(Math.round(value * 100));

/** Tela de serviços. */
export function ServicesView(props: ViewProps<ServicesScope>): Element {
  const s = props.scope;
  const edit = (row: ServiceGridRow, field: ServiceField, label: string, display: string) => (
    <EditCell
      value={row[field]}
      display={display}
      label={t('services.cellOf', { label, name: row.name })}
      changed={row.changed.includes(field)}
      formatOptions={field === 'minutes' ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }}
      onCommit={(value) => void s.onEditCell(row.id, field, value)}
    />
  );
  const columns = (): GridColumn<ServiceGridRow>[] => [
    {
      id: 'name',
      header: t('services.colService'),
      width: 'minmax(220px, 3fr)',
      cell: (r) => (
        <span class="svc-name">
          <i class="svc-swatch" style={{ background: r.color }} aria-hidden="true" />
          {r.name}
        </span>
      ),
    },
    ...(s.category ? [] : [{ id: 'category', header: t('services.colCategory'), width: 'minmax(120px, 1fr)', cell: (r: ServiceGridRow) => <span>{r.categoryName}</span> }]),
    { id: 'minutes', header: t('services.colMinutes'), align: 'right', width: '110px', cell: (r) => edit(r, 'minutes', t('services.colMinutes'), formatMinutes(r.minutes)) },
    { id: 'P', header: t('services.sizes.P'), align: 'right', width: '120px', cell: (r) => edit(r, 'P', t('services.sizePrices.P'), reais(r.P)) },
    { id: 'M', header: t('services.sizes.M'), align: 'right', width: '120px', cell: (r) => edit(r, 'M', t('services.sizePrices.M'), reais(r.M)) },
    { id: 'G', header: t('services.sizes.G'), align: 'right', width: '120px', cell: (r) => edit(r, 'G', t('services.sizePrices.G'), reais(r.G)) },
    { id: 'GG', header: t('services.sizes.GG'), align: 'right', width: '120px', cell: (r) => edit(r, 'GG', t('services.sizePrices.GG'), reais(r.GG)) },
  ];
  const tabValue = (id: string | undefined) => id ?? '*';
  return (
    <div class="page-fill">
      <PageHeader
        title={t('services.title')}
        subtitle={s.summary}
        actions={
          <>
            <Button disabled={!s.hasPending || s.saving} onClick={() => void s.onDiscard()}>
              {t('services.discard')}
            </Button>
            <Button variant="primary" disabled={!s.hasPending || s.saving} onClick={() => void s.onSave()}>
              {s.saving ? t('services.saving') : t('services.save')}
            </Button>
            <Button onClick={() => void s.onNew()}>{t('services.newService')}</Button>
          </>
        }
      />
      <TabBar
        ariaLabel={t('services.categories')}
        tabs={s.tabs.map((tab) => ({ value: tabValue(tab.id), label: tab.label }))}
        value={tabValue(s.category)}
        onChange={(value) => void s.onSelectCategory(s.tabs.find((tab) => tabValue(tab.id) === value)?.id)}
      />
      <div class="toolbar svc-toolbar">
        <TextField class="svc-adjust" label={t('services.adjust')} value={s.adjustText} onInput={s.onSyncAdjust} onEnter={() => s.adjustPercent !== undefined && void s.onAdjust()} />
        <Button disabled={s.adjustPercent === undefined || s.loading} onClick={() => void s.onAdjust()}>
          {t('services.adjustApply')}
        </Button>
        <span class="toolbar-note">{t('services.hint')}</span>
      </div>
      <Show when={s.notice}>
        <p class="notice" role="status">
          {s.notice}
        </p>
      </Show>
      <DataGrid ariaLabel={t('services.title')} rowKey={(row) => row.id} columns={columns()} rows={s.rows} loading={s.loading} error={s.error} empty={t('services.empty')} />
    </div>
  );
}

/** Serviço novo (diálogo). */
export function ServiceNewView(props: ViewProps<ServiceNewScope>): Element {
  const s = props.scope;
  return (
    <div class="stack">
      <Show when={s.failure}>
        <p class="form-error" role="alert">
          {s.failure}
        </p>
      </Show>
      <div class="form-grid">
        <TextField class="span-12" label={t('services.form.name')} value={s.name} onInput={s.onSyncName} error={s.nameError ?? undefined} autofocus />
        <Select
          class="span-8"
          label={t('services.form.category')}
          placeholder={t('services.form.choose')}
          options={s.categories.map((category, index) => ({ value: String(index), label: category.label }))}
          value={s.categoryIndex < 0 ? '' : String(s.categoryIndex)}
          onChange={(value) => s.onPickCategory(Number(value))}
          error={s.categoryError ?? undefined}
        />
        <TextField class="span-4" label={t('services.form.minutes')} value={s.minutesText} onInput={s.onSyncMinutes} error={s.minutesError ?? undefined} />
        <For each={s.sizes}>
          {(size) => (
            <TextField class="span-3" label={t('services.form.price', { size: s.sizeLabels[size] })} value={s.prices[size]} onInput={(text) => s.onSyncPrice(size, text)} error={s.priceError(size) ?? undefined} placeholder={t('services.form.pricePlaceholder')} />
          )}
        </For>
      </div>
      <div class="form-actions">
        <Button onClick={() => void s.onClose()}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={s.saving} onClick={() => void s.onSave()}>
          {s.saving ? t('services.saving') : t('services.save')}
        </Button>
      </div>
    </div>
  );
}

/** Registra as views de serviços. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ServicesScope, ServicesView);
  rv(ServiceNewScope, ServiceNewView);
}
