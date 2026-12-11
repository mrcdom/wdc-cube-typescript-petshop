/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Os cartões do painel: filhos dedicados (padrão 9.3), um por tipo. O painel (dono) os cria, arruma e
 * libera; os dados vêm de um pedido só do dono (`/dashboard`), que os entrega a cada cartão por `show`. Os
 * cartões não têm parâmetros próprios: a identidade da pilha (quais e em que ordem) é do dono.
 */
import { ChildPresenter, untracked } from 'wdc-cube';
import { formatMoney, reuseRows } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { PERIOD_LABELS, type Period } from '../../../../components/period-picker/period';
import { CampaignEditorKeys } from '../campaigns/editor/campaign-editor.key';
import { ProductDetailKeys } from '../products/detail/product-detail.key';
import { SalesKeys } from '../sales/sales.key';
import { ScheduleKeys } from '../schedule/schedule.key';
import { ScheduleVisitKeys } from '../schedule/visit/schedule-visit.key';
import { StockKeys } from '../stock/stock.key';
import {
  ScheduleCardScope,
  AlertsCardScope,
  CampaignsCardScope,
  GoalCardScope,
  NextVisitScope,
  ProductsCardScope,
  SalesCardScope,
  type DashCardScope,
} from './card.scope';
import { CARD_LABELS, type CardId } from './cards';
import type { DashboardData } from 'petshop-shared-api';

/** Próximo atendimento (a linha da agenda). */
type DashboardVisit = DashboardData['next'][number];
import type { DashboardPresenter } from './dashboard.presenter';

/** Dia e mês curtos do idioma (`04/12`, `12/04`). */
const dayMonth = (iso: string) => I18n.INSTANCE.date(iso, { day: '2-digit', month: '2-digit' });

/** O que o dono sabe de cada cartão. */
export abstract class DashboardCard<S extends DashCardScope = DashCardScope> extends ChildPresenter<DashboardPresenter, S> {
  protected constructor(
    owner: DashboardPresenter,
    readonly id: CardId,
    create: () => S,
  ) {
    // objeto novo: fora do diário do flip (NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => {
        const scope = create();
        scope.title = CARD_LABELS[id];
        return scope;
      }),
    );
  }

  /** Desenha os dados do painel (o mesmo pedido para todos os cartões). */
  show(data: DashboardData, period: Period): void {
    this.scope.loading = false;
    this.fill(data, period);
  }

  protected abstract fill(data: DashboardData, period: Period): void;
}

/** Atendimentos de hoje. */
class ScheduleCard extends DashboardCard<ScheduleCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'schedule', () => new ScheduleCardScope());
    // ações próprias: ligadas uma vez, fora do diário (objeto novo)
    untracked(() => {
      this.scope.onOpenSchedule = this.action(async () => {
        await new ScheduleKeys(this.owner.app).flip();
      });
    });
  }

  protected fill(data: DashboardData): void {
    const scope = this.scope;
    scope.total = data.visits.total;
    scope.done = data.visits.done;
    scope.inProgress = data.visits.inProgress;
    scope.upcoming = data.visits.upcoming;
    scope.cancelled = data.visits.cancelled;
    scope.occupancy = data.occupancy;
    scope.next = reuseRows(
      scope.next,
      data.next,
      (visit) => visit.id,
      (visit, reuse) => this.rowOf(visit, data.date, reuse),
    );
  }

  private rowOf(visit: DashboardVisit, today: string, reuse?: NextVisitScope): NextVisitScope {
    const row = reuse ?? new NextVisitScope();
    const time = visit.start.slice(11, 16);
    row.identity = visit.id;
    row.when = visit.start.startsWith(today) ? time : `${dayMonth(visit.start)} ${time}`;
    row.pet = visit.petName;
    row.customer = visit.customerName;
    row.services = visit.serviceNames.join(' + ');
    row.professional = visit.professionalName;
    row.color = visit.color;
    if (!reuse) {
      row.onOpen = this.action(async () => {
        const keys = new ScheduleVisitKeys(this.owner.app);
        keys.visit = Number(row.identity);
        await keys.flip();
      });
      row.update = this.update;
    }
    return row;
  }
}

/** Faturamento. */
class SalesCard extends DashboardCard<SalesCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'sales', () => new SalesCardScope());
    // ações próprias: ligadas uma vez, fora do diário (objeto novo)
    untracked(() => {
      this.scope.onOpenSales = this.action(async () => {
        await new SalesKeys(this.owner.app).flip();
      });
    });
  }

  protected fill(data: DashboardData, period: Period): void {
    this.scope.revenue = data.sales.revenue;
    this.scope.ticket = data.sales.ticket;
    this.scope.count = data.sales.count;
    this.scope.periodLabel = PERIOD_LABELS[period];
    this.scope.daily = data.daily.map((day) => {
      const label = dayMonth(day.date);
      return { ...day, label, reais: day.revenue / 100, hint: t('dashboard.sales.hint', { label, money: formatMoney(day.revenue), count: day.count }) };
    });
  }
}

/** Meta do mês. */
class GoalCard extends DashboardCard<GoalCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'goals', () => new GoalCardScope());
  }

  protected fill(data: DashboardData): void {
    this.scope.monthly = data.goal.monthly;
    this.scope.achieved = data.goal.achieved;
  }
}

/** Campanhas no ar. */
class CampaignsCard extends DashboardCard<CampaignsCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'campaigns', () => new CampaignsCardScope());
    // ações próprias: ligadas uma vez, fora do diário (objeto novo)
    untracked(() => {
      this.scope.onOpenCampaign = this.action(async (id: number) => {
        const keys = new CampaignEditorKeys(this.owner.app);
        keys.campaign = id;
        await keys.flip();
      });
    });
  }

  protected fill(data: DashboardData): void {
    const banners = data.campaigns.map((c) => ({ id: c.id, title: c.title, imageUrl: this.owner.imageUrl(c.bannerUrl) }));
    // a mesma lista não troca o array (o banner reinicia o ciclo quando a lista muda)
    if (JSON.stringify(banners) !== JSON.stringify(this.scope.banners)) this.scope.banners = banners;
  }
}

/** Mais vendidos. */
class ProductsCard extends DashboardCard<ProductsCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'products', () => new ProductsCardScope());
    // ações próprias: ligadas uma vez, fora do diário (objeto novo)
    untracked(() => {
      this.scope.onOpenProduct = this.action(async (id: number) => {
        const keys = new ProductDetailKeys(this.owner.app);
        keys.product = id;
        await keys.flip();
      });
    });
  }

  protected fill(data: DashboardData): void {
    const max = Math.max(1, ...data.topProducts.map((p) => p.quantity));
    const min = Math.min(max, ...data.topProducts.map((p) => p.quantity));
    const top = data.topProducts.slice(0, 12);
    // dois produtos da mesma linha (variantes): o nome curto não os distingue, vale o completo
    const lines = new Map<string, number>();
    for (const p of top) lines.set(p.shortName ?? p.name, (lines.get(p.shortName ?? p.name) ?? 0) + 1);
    this.scope.products = top.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName && lines.get(p.shortName) === 1 ? p.shortName : p.name,
      quantity: p.quantity,
      revenue: p.revenue,
      weight: max === min ? 3 : 1 + Math.round(((p.quantity - min) / (max - min)) * 4),
      hint: t('dashboard.products.hint', { name: p.name, quantity: p.quantity, money: formatMoney(p.revenue) }),
    }));
  }
}

/** Alertas de estoque. */
class AlertsCard extends DashboardCard<AlertsCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'alerts', () => new AlertsCardScope());
    // ações próprias: ligadas uma vez, fora do diário (objeto novo)
    untracked(() => {
      this.scope.onOpenStock = this.action(async () => {
        const keys = new StockKeys(this.owner.app);
        keys.alertsOnly = true;
        await keys.flip();
      });
    });
  }

  protected fill(data: DashboardData): void {
    this.scope.lowStock = data.alerts.lowStock;
    this.scope.expiring = data.alerts.expiring;
  }
}

/** Cria o cartão do id. */
export function createCard(id: CardId, owner: DashboardPresenter): DashboardCard {
  switch (id) {
    case 'schedule':
      return new ScheduleCard(owner);
    case 'sales':
      return new SalesCard(owner);
    case 'goals':
      return new GoalCard(owner);
    case 'campaigns':
      return new CampaignsCard(owner);
    case 'products':
      return new ProductsCard(owner);
    case 'alerts':
      return new AlertsCard(owner);
  }
}
