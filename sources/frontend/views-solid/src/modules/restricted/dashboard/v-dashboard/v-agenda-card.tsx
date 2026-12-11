/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { For, Show, type Element } from 'solid-js';
import type { ViewProps } from 'wdc-cube-solid';
import { ScheduleCardScope } from 'petshop-frontend-presentation/dashboard';
import { t } from 'petshop-frontend-presentation/i18n';
import { Chart, cssVar, type ChartOption } from '../../../../components/ui';
import { Frame } from './frame';
import { linkAction } from './helpers';

/** Atendimentos de hoje. */
export function AgendaCardView(props: ViewProps<ScheduleCardScope>): Element {
  const s = props.scope;
  const gauge = (): ChartOption => ({
    series: [
      {
        type: 'gauge',
        startAngle: 200,
        endAngle: -20,
        min: 0,
        max: 100,
        radius: '100%',
        center: ['50%', '62%'],
        progress: { show: true, width: 14, itemStyle: { color: cssVar('--brand-600') } },
        axisLine: { lineStyle: { width: 14, color: [[1, cssVar('--surface-3')]] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        anchor: { show: false },
        title: { offsetCenter: [0, '30%'], fontSize: 12, color: cssVar('--ink-mute') },
        detail: { offsetCenter: [0, '-5%'], fontSize: 26, fontWeight: 700, color: cssVar('--brand-900'), formatter: '{value}%' },
        data: [{ value: s.occupancyPercent, name: t('dashboard.schedule.occupancy') }],
      },
    ],
  });
  return (
    <Frame card={s} class="dash-wide" action={linkAction(t('dashboard.schedule.open'), () => void s.onOpenSchedule())}>
      <div class="agenda-card">
        <div class="agenda-card-gauge">
          <Chart option={gauge()} height={150} ariaLabel={t('dashboard.schedule.occupancyAria', { percent: s.occupancyPercent })} />
          <strong class="agenda-card-total">{t('dashboard.schedule.total', { count: s.total })}</strong>
          <span class="muted">{s.statusLine}</span>
        </div>
        <div class="agenda-card-next">
          <div class="field-label">{t('dashboard.schedule.next')}</div>
          <Show when={s.next.length} fallback={<p class="muted">{t('dashboard.schedule.nothingMore')}</p>}>
            <ul class="next-list">
              <For each={s.next}>
                {(visit) => (
                  <li>
                    <button type="button" class="next-item" style={{ '--card': visit.color }} onClick={() => void visit.onOpen()}>
                      <span class="next-when">{visit.when}</span>
                      <span class="next-text">
                        <span>
                          <strong>{visit.pet}</strong> · {visit.customer}
                        </span>
                        <span class="muted">
                          {visit.services} · {visit.professional}
                        </span>
                      </span>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      </div>
    </Frame>
  );
}
