/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The dashboard cards: dedicated children (pattern 9.3), one per kind. The dashboard (owner) creates, arranges and
 * releases them; the data comes from a single request of the owner (`/dashboard`), which hands it to each card through `show`. The
 * cards have no parameters of their own: the identity of the stack (which ones and in what order) belongs to the owner.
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

/** Next visit (the schedule row). */
type DashboardVisit = DashboardData['next'][number];
import type { DashboardPresenter } from './dashboard.presenter';

/** The language's short day and month (`04/12`, `12/04`). */
const dayMonth = (iso: string) => I18n.INSTANCE.date(iso, { day: '2-digit', month: '2-digit' });

/** What the owner knows about each card. */
export abstract class DashboardCard<S extends DashCardScope = DashCardScope> extends ChildPresenter<DashboardPresenter, S> {
  protected constructor(
    owner: DashboardPresenter,
    readonly id: CardId,
    create: () => S,
  ) {
    // new object: outside the flip journal (NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => {
        const scope = create();
        scope.title = CARD_LABELS[id];
        return scope;
      }),
    );
  }

  /** Draws the dashboard data (the same request for all cards). */
  show(data: DashboardData, period: Period): void {
    this.scope.loading = false;
    this.fill(data, period);
  }

  protected abstract fill(data: DashboardData, period: Period): void;
}

/** Today's visits. */
class ScheduleCard extends DashboardCard<ScheduleCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'schedule', () => new ScheduleCardScope());
    // own actions: bound once, outside the journal (new object)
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
    // own actions: bound once, outside the journal (new object)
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

/** Goal of the month. */
class GoalCard extends DashboardCard<GoalCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'goals', () => new GoalCardScope());
  }

  protected fill(data: DashboardData): void {
    this.scope.monthly = data.goal.monthly;
    this.scope.achieved = data.goal.achieved;
  }
}

/** Campaigns on air. */
class CampaignsCard extends DashboardCard<CampaignsCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'campaigns', () => new CampaignsCardScope());
    // own actions: bound once, outside the journal (new object)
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
    // the same list does not replace the array (the banner restarts the cycle when the list changes)
    if (JSON.stringify(banners) !== JSON.stringify(this.scope.banners)) this.scope.banners = banners;
  }
}

/** Best sellers. */
class ProductsCard extends DashboardCard<ProductsCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'products', () => new ProductsCardScope());
    // own actions: bound once, outside the journal (new object)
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
    // two products of the same line (variants): the short name does not tell them apart, the full one does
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

/** Stock alerts. */
class AlertsCard extends DashboardCard<AlertsCardScope> {
  constructor(owner: DashboardPresenter) {
    super(owner, 'alerts', () => new AlertsCardScope());
    // own actions: bound once, outside the journal (new object)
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

/** Creates the card of the id. */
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
