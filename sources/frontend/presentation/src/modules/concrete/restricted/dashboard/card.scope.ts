/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes of the dashboard cards (stacked segments, pattern 9.3). Each card has its own scope kind,
 * and the view draws the common frame and the kind's body.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';

/**
 * Common frame: title, position in the stack and the arranging actions.
 */
@Observable
export abstract class DashCardScope extends Scope {
  @observe() title = '';
  /** First in the stack (does not move up). */
  @observe() first = false;
  /** Last in the stack (does not move down). */
  @observe() last = false;
  /** Waiting for the dashboard data. */
  @observe() loading = true;

  onMoveUp = Scope.ASYNC_ACTION;
  onMoveDown = Scope.ASYNC_ACTION;
  onRemove = Scope.ASYNC_ACTION;
}

/** Row of "next visits". */
@Observable
export class NextVisitScope extends Scope {
  /** Time (`HH:MM`) or day and time, if not today. */
  @observe() when = '';
  @observe() pet = '';
  @observe() customer = '';
  @observe() services = '';
  @observe() professional = '';
  /** Color of the service (the same as in the schedule). */
  @observe() color = '#888888';

  onOpen = Scope.ASYNC_ACTION;
}

/** Today's visits: counts, occupancy and the next ones. */
@Observable
export class ScheduleCardScope extends DashCardScope {
  @observe() total = 0;
  @observe() done = 0;
  @observe() inProgress = 0;
  @observe() upcoming = 0;
  @observe() cancelled = 0;
  /** Occupancy of the professionals (0 to 1). */
  @observe() occupancy = 0;
  @observe() next: NextVisitScope[] = [];

  onOpenSchedule = Scope.ASYNC_ACTION;

  /** Occupancy as a whole percentage (the gauge). */
  get occupancyPercent(): number {
    return Math.round(this.occupancy * 100);
  }

  /** Summary of the statuses, for display. */
  get statusLine(): string {
    return t('dashboard.schedule.status', { done: this.done, inProgress: this.inProgress, upcoming: this.upcoming, cancelled: this.cancelled });
  }
}

/** A day of revenue (raw, for the chart). */
export interface DailyRevenue {
  /** Data ISO. */
  date: string;
  /** Cents. */
  revenue: number;
  /** Sales in the day. */
  count: number;
  /** Axis label (`DD/MM`). */
  label: string;
  /** In reais (the chart value; the axis abbreviates thousands). */
  reais: number;
  /** Point tooltip ("04/12: R$ 1.234,00 em 12 vendas"). */
  hint: string;
}

/** Revenue: today and the period's daily series. */
@Observable
export class SalesCardScope extends DashCardScope {
  /** Centavos, hoje. */
  @observe() revenue = 0;
  /** Today's average ticket, in cents. */
  @observe() ticket = 0;
  @observe() count = 0;
  /** Name of the series' period. */
  @observe() periodLabel = '';
  /** Daily series (raw: the chart does the math). */
  @observe() daily: DailyRevenue[] = [];

  onOpenSales = Scope.ASYNC_ACTION;

  get revenueLabel(): string {
    return formatMoney(this.revenue);
  }

  get ticketLabel(): string {
    return formatMoney(this.ticket);
  }

  /** Total of the period, for display. */
  get periodTotalLabel(): string {
    return formatMoney(this.daily.reduce((sum, day) => sum + day.revenue, 0));
  }
}

/** Goal of the month. */
@Observable
export class GoalCardScope extends DashCardScope {
  /** Cents. */
  @observe() monthly = 0;
  /** Cents. */
  @observe() achieved = 0;

  /** Fraction achieved (0 to 1, may exceed 1). */
  get ratio(): number {
    return this.monthly ? this.achieved / this.monthly : 0;
  }

  get achievedLabel(): string {
    return formatMoney(this.achieved);
  }

  get monthlyLabel(): string {
    return formatMoney(this.monthly);
  }

  /** "68% da meta" or "Meta batida: 112%". */
  get ratioLabel(): string {
    const percent = Math.round(this.ratio * 100);
    return percent >= 100 ? t('dashboard.goal.reached', { percent }) : t('dashboard.goal.ofGoal', { percent });
  }

  /** What is missing, for display. */
  get remainingLabel(): string {
    const remaining = this.monthly - this.achieved;
    return remaining > 0 ? t('dashboard.goal.remaining', { money: formatMoney(remaining) }) : t('dashboard.goal.congrats');
  }
}

/** A campaign on air (banner). */
export interface CampaignBanner {
  id: number;
  title: string;
  /** Image address. */
  imageUrl: string;
}

/** Campaigns on air: the banners. */
@Observable
export class CampaignsCardScope extends DashCardScope {
  @observe() banners: CampaignBanner[] = [];

  /** Opens the campaign (by id) in the editor. */
  onOpenCampaign = Scope.ASYNC_ACTION_NUMBER;
}

/** A product of the cloud. */
export interface TopProduct {
  id: number;
  name: string;
  quantity: number;
  /** Cents. */
  revenue: number;
  /** Short name (the first three words), for the cloud. */
  shortName: string;
  /** Weight in the cloud (1 to 5). */
  weight: number;
  /** Tooltip: quantity and revenue. */
  hint: string;
}

/** Best sellers in the period (cloud). */
@Observable
export class ProductsCardScope extends DashCardScope {
  @observe() products: TopProduct[] = [];

  onOpenProduct = Scope.ASYNC_ACTION_NUMBER;
}

/** Stock alerts. */
@Observable
export class AlertsCardScope extends DashCardScope {
  @observe() lowStock = 0;
  @observe() expiring = 0;

  onOpenStock = Scope.ASYNC_ACTION;

  get lowStockLabel(): string {
    return t('dashboard.alerts.lowStock', { count: this.lowStock });
  }

  get expiringLabel(): string {
    return t('dashboard.alerts.expiring', { count: this.expiring });
  }

  /** All in order? */
  get clear(): boolean {
    return this.lowStock === 0 && this.expiring === 0;
  }
}
