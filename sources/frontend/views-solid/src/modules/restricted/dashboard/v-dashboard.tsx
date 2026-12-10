/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Painel: seletor de período e a pilha de cartões reordenáveis (↑ ↓ ✕). Cada tipo de cartão é um scope com a sua
 * view; a moldura (título e as ações de arrumar) é comum. Ocupação em mostrador, meta em anel, faturamento em
 * barras, campanhas em banner rotativo, mais vendidos em nuvem, alertas de estoque e próximos atendimentos.
 */
import { createSignal, For, onCleanup, Show, type Element } from 'solid-js';
import type { ViewFactory, ViewProps } from 'wdc-cube-solid';
import {
  AgendaCardScope,
  AlertsCardScope,
  CampaignsCardScope,
  DashboardScope,
  GoalCardScope,
  ProductsCardScope,
  SalesCardScope,
  type DashCardScope,
} from 'petshop-frontend-presentation/dashboard';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Slot } from '../../../components/slot';
import { Button, Chart, cssVar, Icon, MenuButton, PageHeader, type ChartOption } from '../../../components/ui';
import './dashboard.css';

/** O painel. */
export function DashboardView(props: ViewProps<DashboardScope>): Element {
  const s = props.scope;
  return (
    <div class="dashboard">
      <PageHeader
        title={s.title}
        subtitle={s.subtitle}
        actions={
          <>
            <Show when={s.hidden.length}>
              <MenuButton label={t('dashboard.addCard')} actions={s.hidden.map((card) => ({ label: card.label, onSelect: () => void s.onAddCard(card.id) }))} />
            </Show>
            <Show when={!s.isDefault}>
              <Button size="sm" variant="ghost" onClick={() => void s.onResetCards()}>
                {t('dashboard.resetCards')}
              </Button>
            </Show>
          </>
        }
      >
        <div class="dashboard-period">
          <Slot scope={s.periodPicker} />
        </div>
      </PageHeader>
      <Show when={s.error}>
        <p class="form-error" role="alert">
          {s.error}{' '}
          <Button size="sm" onClick={() => void s.onRetry()}>
            {t('dashboard.retry')}
          </Button>
        </p>
      </Show>
      <div class="dash-cards">
        <For each={s.cards}>{(card) => <Slot scope={card} />}</For>
      </div>
      <Show when={!s.cards.length}>
        <p class="muted">{t('dashboard.empty')}</p>
      </Show>
    </div>
  );
}

/** A moldura comum: título e as ações de arrumar a pilha. */
function Frame(props: { card: DashCardScope; class?: string; action?: Element; children?: Element }): Element {
  const c = props.card;
  return (
    <section class={['card', 'dash-card', props.class, c.loading && 'dash-loading']} aria-busy={c.loading ? 'true' : 'false'}>
      <header class="card-header">
        <h2 class="card-title">{c.title}</h2>
        <div class="spacer" />
        {props.action}
        <div class="dash-tools">
          <button type="button" class="icon-btn" aria-label={t('dashboard.moveUp', { title: c.title })} disabled={c.first} onClick={() => void c.onMoveUp()}>
            ↑
          </button>
          <button type="button" class="icon-btn" aria-label={t('dashboard.moveDown', { title: c.title })} disabled={c.last} onClick={() => void c.onMoveDown()}>
            ↓
          </button>
          <button type="button" class="icon-btn" aria-label={t('dashboard.remove', { title: c.title })} onClick={() => void c.onRemove()}>
            <Icon name="close" size={14} />
          </button>
        </div>
      </header>
      {props.children}
    </section>
  );
}

const linkAction = (label: string, run: () => void) => (
  <Button size="sm" variant="ghost" onClick={run}>
    {label}
  </Button>
);

/** Atendimentos de hoje. */
export function AgendaCardView(props: ViewProps<AgendaCardScope>): Element {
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
        data: [{ value: s.occupancyPercent, name: t('dashboard.agenda.occupancy') }],
      },
    ],
  });
  return (
    <Frame card={s} class="dash-wide" action={linkAction(t('dashboard.agenda.open'), () => void s.onOpenSchedule())}>
      <div class="agenda-card">
        <div class="agenda-card-gauge">
          <Chart option={gauge()} height={150} ariaLabel={t('dashboard.agenda.occupancyAria', { percent: s.occupancyPercent })} />
          <strong class="agenda-card-total">{t('dashboard.agenda.total', { count: s.total })}</strong>
          <span class="muted">{s.statusLine}</span>
        </div>
        <div class="agenda-card-next">
          <div class="field-label">{t('dashboard.agenda.next')}</div>
          <Show when={s.next.length} fallback={<p class="muted">{t('dashboard.agenda.nothingMore')}</p>}>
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

/** Faturamento: hoje e as barras do período. */
export function SalesCardView(props: ViewProps<SalesCardScope>): Element {
  const s = props.scope;
  const option = (): ChartOption => ({
    grid: { left: 48, right: 8, top: 10, bottom: 24 },
    tooltip: { trigger: 'axis', formatter: (params: { dataIndex: number }[]) => s.daily[params[0]!.dataIndex]?.hint ?? '' },
    xAxis: { type: 'category', data: s.daily.map((day) => day.label), axisTick: { show: false }, axisLabel: { color: cssVar('--ink-mute') } },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: cssVar('--line-soft') } },
      axisLabel: { color: cssVar('--ink-mute'), formatter: (value: number) => (value >= 1000 ? t('dashboard.sales.thousands', { value: I18n.INSTANCE.number(Math.round(value / 1000)) }) : I18n.INSTANCE.number(value)) },
    },
    series: [{ type: 'bar', data: s.daily.map((day) => day.reais), itemStyle: { color: cssVar('--brand-600'), borderRadius: [3, 3, 0, 0] }, barMaxWidth: 18 }],
  });
  return (
    <Frame card={s} class="dash-wide" action={linkAction(t('dashboard.sales.open'), () => void s.onOpenSales())}>
      <div class="kpis dash-kpis">
        <div class="kpi">
          <strong>{s.revenueLabel}</strong>
          <span>{t('dashboard.sales.today', { count: s.count })}</span>
        </div>
        <div class="kpi">
          <strong>{s.ticketLabel}</strong>
          <span>{t('dashboard.sales.ticket')}</span>
        </div>
        <div class="kpi">
          <strong>{s.periodTotalLabel}</strong>
          <span>{s.periodLabel}</span>
        </div>
      </div>
      <Chart option={option()} height={200} ariaLabel={t('dashboard.sales.aria', { period: s.periodLabel, total: s.periodTotalLabel })} />
    </Frame>
  );
}

/** Anel de progresso (SVG próprio). */
function Ring(props: { ratio: number; label: string }): Element {
  const r = 52;
  const length = 2 * Math.PI * r;
  const shown = () => Math.min(1, Math.max(0, props.ratio));
  return (
    <svg class="ring" viewBox="0 0 128 128" role="img" aria-label={props.label}>
      <circle cx="64" cy="64" r={r} class="ring-track" />
      <circle cx="64" cy="64" r={r} class={['ring-fill', props.ratio >= 1 && 'ring-done']} stroke-dasharray={`${length * shown()} ${length}`} transform="rotate(-90 64 64)" />
      <text x="64" y="70" text-anchor="middle" class="ring-text">
        {Math.round(props.ratio * 100)}%
      </text>
    </svg>
  );
}

/** Meta do mês. */
export function GoalCardView(props: ViewProps<GoalCardScope>): Element {
  const s = props.scope;
  return (
    <Frame card={s}>
      <div class="goal">
        <Ring ratio={s.ratio} label={s.ratioLabel} />
        <div class="stack goal-text">
          <strong>{s.ratioLabel}</strong>
          <span>{t('dashboard.goal.achievedOf', { achieved: s.achievedLabel, monthly: s.monthlyLabel })}</span>
          <span class="muted">{s.remainingLabel}</span>
        </div>
      </div>
    </Frame>
  );
}

/** Intervalo do banner rotativo. */
const BANNER_MS = 5000;

/** Campanhas no ar: banner rotativo (pausa com o ponteiro em cima). */
export function CampaignsCardView(props: ViewProps<CampaignsCardScope>): Element {
  const s = props.scope;
  const [index, setIndex] = createSignal(0);
  const [paused, setPaused] = createSignal(false);
  const current = () => (s.banners.length ? index() % s.banners.length : 0);
  const timer = setInterval(() => !paused() && s.banners.length > 1 && setIndex((i) => (i + 1) % s.banners.length), BANNER_MS);
  onCleanup(() => clearInterval(timer));
  return (
    <Frame card={s}>
      <Show when={s.banners.length} fallback={<p class="muted">{t('dashboard.campaigns.empty')}</p>}>
        <div class="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription={t('dashboard.campaigns.carousel')}>
          <For each={s.banners}>
            {(banner, i) => (
              <button
                type="button"
                class={['carousel-slide', i() === current() && 'carousel-on']}
                aria-hidden={i() === current() ? 'false' : 'true'}
                tabindex={i() === current() ? 0 : -1}
                onClick={() => void s.onOpenCampaign(banner.id)}
              >
                <img src={banner.imageUrl} alt="" />
                <span class="carousel-title">{banner.title}</span>
              </button>
            )}
          </For>
          <div class="carousel-dots">
            <For each={s.banners}>
              {(banner, i) => (
                <button type="button" class={['carousel-dot', i() === current() && 'carousel-dot-on']} aria-label={t('dashboard.campaigns.show', { title: banner.title })} onClick={() => setIndex(i())} />
              )}
            </For>
          </div>
        </div>
      </Show>
    </Frame>
  );
}

/** Mais vendidos: nuvem de produtos. */
export function ProductsCardView(props: ViewProps<ProductsCardScope>): Element {
  const s = props.scope;
  return (
    <Frame card={s}>
      <Show when={s.products.length} fallback={<p class="muted">{t('dashboard.products.empty')}</p>}>
        <div class="tag-cloud dash-cloud">
          <For each={s.products}>
            {(product) => (
              <button type="button" class="tag" style={{ 'font-size': `${0.8 + product.weight * 0.22}em` }} title={product.hint} onClick={() => void s.onOpenProduct(product.id)}>
                {product.shortName}
              </button>
            )}
          </For>
        </div>
      </Show>
    </Frame>
  );
}

/** Alertas de estoque. */
export function AlertsCardView(props: ViewProps<AlertsCardScope>): Element {
  const s = props.scope;
  return (
    <Frame card={s} action={linkAction(t('dashboard.alerts.open'), () => void s.onOpenStock())}>
      <Show when={!s.clear} fallback={<p class="dash-ok">{t('dashboard.alerts.ok')}</p>}>
        <ul class="alerts">
          <li class={s.lowStock ? 'alert-warn' : undefined}>{s.lowStockLabel}</li>
          <li class={s.expiring ? 'alert-danger' : undefined}>{s.expiringLabel}</li>
        </ul>
      </Show>
    </Frame>
  );
}

/** Registra as views do painel. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(DashboardScope, DashboardView);
  rv(AgendaCardScope, AgendaCardView);
  rv(SalesCardScope, SalesCardView);
  rv(GoalCardScope, GoalCardView);
  rv(CampaignsCardScope, CampaignsCardView);
  rv(ProductsCardScope, ProductsCardView);
  rv(AlertsCardScope, AlertsCardView);
}
