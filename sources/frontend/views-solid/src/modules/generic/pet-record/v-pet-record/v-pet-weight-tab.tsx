/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { PetWeightTabScope, type WeightPoint } from 'petshop-frontend-presentation/pet-record';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Button, Chart, cssVar, DataGrid, DateField, Icon, TextField, type ChartOption, type GridColumn } from '../../../../components/ui';

/** Weight: chart, new weighing and the list. */
export function PetWeightTabView(props: ViewProps<PetWeightTabScope>): Element {
  const s = props.scope;
  const dayMonth = new Intl.DateTimeFormat(I18n.INSTANCE.locale, { day: '2-digit', month: '2-digit' });
  const option = (): ChartOption => {
    const brand = cssVar('--brand-700') || '#13706a';
    return {
      grid: { left: 48, right: 24, top: 16, bottom: 32 },
      tooltip: { trigger: 'axis', valueFormatter: (v: unknown) => t('pets.kg', { value: I18n.INSTANCE.number(Number(v), { maximumFractionDigits: 3 }) }) },
      xAxis: { type: 'time', axisLabel: { formatter: (v: number) => dayMonth.format(v) } },
      yAxis: { type: 'value', scale: true, axisLabel: { formatter: (v: number) => I18n.INSTANCE.number(v) } },
      series: [
        {
          type: 'line',
          name: t('pets.weight.series'),
          smooth: true,
          symbolSize: 8,
          color: brand,
          areaStyle: { opacity: 0.12 },
          data: s.points.map((p) => [p.date, p.kg]),
        },
      ],
    };
  };
  const columns: GridColumn<WeightPoint>[] = [
    { id: 'date', header: t('pets.weight.columns.date'), width: '120px', cell: (p) => p.dateLabel },
    { id: 'weight', header: t('pets.weight.columns.weight'), align: 'right', width: '100px', cell: (p) => p.weightLabel },
    { id: 'delta', header: t('pets.weight.columns.delta'), align: 'right', width: '100px', cell: (p) => p.deltaLabel },
    {
      id: 'remove',
      header: '',
      width: '48px',
      cell: (p) => (
        <Show when={!s.readOnly}>
          <button type="button" class="icon-btn" aria-label={t('pets.weight.remove', { date: p.dateLabel })} onClick={() => void s.onRemove(p.date)}>
            <Icon name="trash" size={16} />
          </button>
        </Show>
      ),
    },
  ];
  return (
    <div class="stack">
      <div>
        {t('pets.weight.current')}
        <strong>{s.currentLabel}</strong>
      </div>
      <Show when={s.points.length > 0} fallback={<p class="muted">{t('pets.weight.none')}</p>}>
        <Chart option={option()} height={240} ariaLabel={t('pets.weight.chartAria')} />
      </Show>
      <div class="weight-bottom">
        <Show when={!s.readOnly}>
          <form
            class="card stack weight-form"
            onSubmit={(event) => {
              event.preventDefault();
              void s.onAdd();
            }}
          >
            <h3 class="card-title">{t('pets.weight.newTitle')}</h3>
            <DateField label={t('pets.weight.date')} value={s.newDate} onChange={s.onSyncDate} error={s.dateError} />
            <TextField label={t('pets.weight.kg')} placeholder={t('pets.weight.kgPlaceholder')} value={s.newKg} onInput={s.onSyncKg} error={s.kgError} />
            <Show when={s.error}>
              <span class="field-error">{s.error}</span>
            </Show>
            <Button type="submit" variant="primary" disabled={s.saving}>
              {s.saving ? t('pets.weight.registering') : t('pets.weight.register')}
            </Button>
          </form>
        </Show>
        <DataGrid ariaLabel={t('pets.weight.gridAria')} class="weight-grid" columns={columns} rows={[...s.points].reverse()} empty={t('pets.weight.empty')} />
      </div>
    </div>
  );
}
