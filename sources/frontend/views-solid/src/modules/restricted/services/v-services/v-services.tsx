/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import { t } from 'petshop-frontend-presentation/i18n';
import type { ViewProps } from 'wdc-cube-solid';
import { formatMoney } from 'petshop-frontend-presentation/domain';
import { formatMinutes, ServicesScope, type ServiceField, type ServiceGridRow } from 'petshop-frontend-presentation/services';
import { Button, DataGrid, EditCell, PageHeader, TabBar, TextField, type GridColumn } from '../../../../components/ui';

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
    ...(s.category
      ? []
      : [{ id: 'category', header: t('services.colCategory'), width: 'minmax(120px, 1fr)', cell: (r: ServiceGridRow) => <span>{r.categoryName}</span> }]),
    {
      id: 'minutes',
      header: t('services.colMinutes'),
      align: 'right',
      width: '110px',
      cell: (r) => edit(r, 'minutes', t('services.colMinutes'), formatMinutes(r.minutes)),
    },
    { id: 'S', header: t('services.sizes.S'), align: 'right', width: '120px', cell: (r) => edit(r, 'S', t('services.sizePrices.S'), reais(r.S)) },
    { id: 'M', header: t('services.sizes.M'), align: 'right', width: '120px', cell: (r) => edit(r, 'M', t('services.sizePrices.M'), reais(r.M)) },
    { id: 'L', header: t('services.sizes.L'), align: 'right', width: '120px', cell: (r) => edit(r, 'L', t('services.sizePrices.L'), reais(r.L)) },
    { id: 'XL', header: t('services.sizes.XL'), align: 'right', width: '120px', cell: (r) => edit(r, 'XL', t('services.sizePrices.XL'), reais(r.XL)) },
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
        <TextField
          class="svc-adjust"
          label={t('services.adjust')}
          value={s.adjustText}
          onInput={s.onSyncAdjust}
          onEnter={() => s.adjustPercent !== undefined && void s.onAdjust()}
        />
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
      <DataGrid
        ariaLabel={t('services.title')}
        rowKey={(row) => row.id}
        columns={columns()}
        rows={s.rows}
        loading={s.loading}
        error={s.error}
        empty={t('services.empty')}
      />
    </div>
  );
}
