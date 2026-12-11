/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /dashboard` on the server: the day's indicators (visits, occupancy, sales), the month's goal, the daily series
 * of the period, the best-selling products, the campaigns with a banner, the upcoming visits and the stock alerts.
 */
import { DashboardGet } from 'petshop-shared-api';
import { CampaignCriteria, ProductCriteria, StockLevelCriteria, UserCriteria } from 'petshop-backend-domain';
import { Translator } from '../../i18n/i18n';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { openHours } from 'petshop-backend-domain';
import { CATEGORY_PROFILE, workUnitOf } from 'petshop-backend-domain';
import { absMinutes, addDays, dayNumber, isoOfDay, minutesOf } from 'petshop-backend-domain/util/dates';
import { memo, serviceList, unitsById, visitRowsOf } from '../shared-data';
import { usersOf } from '../shared-data/user_rows';
import { paidSales, scopeOf, visitsBetween, type ReportContext } from './report_mapping';
import { fetchAll } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

export class DashboardGetResource extends DashboardGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<DashboardGet.Outcome> {
    const { repo } = this.deps;
    const ctx: ReportContext = { repo, user: session.currentUser, i18n: session.i18n, query: this.queryParams };
    const scope = await scopeOf(ctx, '30d');
    const now = repo.context.now();
    const today = scope.today;
    const nowAbs = absMinutes(now);
    const tomorrow = addDays(today, 1);
    const todayVisits = await visitsBetween(ctx, scope.units, today, tomorrow);
    const count = (statuses: string[]) => todayVisits.filter((v) => statuses.includes(v.status)).length;
    const categories = new Map((await serviceList(repo)).map((s) => [s.id, s.category]));
    const allUnits = await unitsById(repo);
    const units = scope.units.map((id) => allUnits.get(id)!);
    // occupancy: scheduled minutes ÷ the day's professionals' capacity
    let capacity = 0;
    let booked = 0;
    for (const unit of units) {
      const hours = openHours(unit, today);
      if (!hours) continue;
      for (const user of await usersOf(repo, new UserCriteria().unitId().eq(unit.id).profile().in(['veterinarian', 'groomer']))) {
        if (workUnitOf(user, today) === unit.id) capacity += hours[1] - hours[0];
      }
    }
    for (const v of todayVisits) {
      const category = categories.get(v.serviceIds[0]!) ?? '';
      if (v.status !== 'cancelled' && CATEGORY_PROFILE[category] !== 'receptionist') booked += minutesOf(v.end) - minutesOf(v.start);
    }
    const sales = await paidSales(ctx, scope);
    const todaySales = sales.filter((s) => s.at.startsWith(today));
    const revenue = todaySales.reduce((s, x) => s + x.total, 0);
    const monthStart = `${today.slice(0, 8)}01`;
    const monthRevenue = (await paidSales(ctx, { ...scope, from: monthStart })).reduce((s, x) => s + x.total, 0);
    const goal = units.reduce((s, u) => s + u.monthlyGoal, 0);
    const daily = new Map<string, { date: string; revenue: number; count: number }>();
    for (let d = dayNumber(scope.from); d <= dayNumber(scope.to); d++) daily.set(isoOfDay(d), { date: isoOfDay(d), revenue: 0, count: 0 });
    for (const s of sales) {
      const row = daily.get(s.at.slice(0, 10))!;
      row.revenue += s.total;
      row.count++;
    }
    const top = new Map<number, { quantity: number; revenue: number }>();
    for (const s of sales) {
      for (const i of s.items) {
        if (i.kind !== 'product') continue;
        const t = top.get(i.refId) ?? { quantity: 0, revenue: 0 };
        t.quantity += i.quantity;
        t.revenue += i.price * i.quantity - i.discount;
        top.set(i.refId, t);
      }
    }
    const alerts = await memo(repo, `alerts:${scope.units.join(',')}:${today}`, [repo.stock], async () => {
      // counted by the repository: the alerts (status not ok) and the levels expiring within 30 days
      const ofScope = () => new StockLevelCriteria().unitId().in(scope.units);
      const lowStock = await repo.stock.count(ofScope().alert().eq(true));
      const expiring = await repo.stock.count(ofScope().expires().le(addDays(today, 30)));
      return { lowStock, expiring };
    });
    const best = [...top].sort((a, b) => b[1].quantity - a[1].quantity).slice(0, 20);
    // the best sellers' names and lines in one query (a deleted product: the fallback name)
    const named =
      best.length === 0
        ? []
        : await fetchAll(
            repo.products,
            new ProductCriteria()
              .productId()
              .in(best.map(([id]) => id))
              .withProjection({ id: PV.i64, name: PV.str, line: PV.str }),
          );
    const byId = new Map(named.map((p) => [p.id!, p]));
    const deleted = Translator.of(repo.context.locale).t('fallback.deletedProduct');
    const topProducts = best.map(([id, t]) => {
      const product = byId.get(id);
      const name = product?.name ?? deleted;
      return { id, name, shortName: product?.line ?? name, ...t };
    });
    const campaigns = (
      await fetchAll(
        repo.campaigns,
        new CampaignCriteria()
          .status()
          .ne('draft')
          .withProjection({ id: PV.i64, title: PV.str, banner: { id: PV.i64 } }),
      )
    )
      .filter((c) => c.banner?.id)
      .map((c) => ({ id: c.id!, title: c.title ?? '', bannerUrl: `img/banner/${c.banner!.id}.svg` }));
    // after today = from the next day on (starts have minutes; no text sentinel, which SQL rejects)
    const later = await visitsBetween(ctx, scope.units, addDays(today, 1));
    const next = await visitRowsOf(
      repo,
      todayVisits
        .concat(later.filter((v) => v.start > `${today}T23:59`))
        .filter((v) => (v.status === 'scheduled' || v.status === 'confirmed') && absMinutes(v.start) >= nowAbs)
        .sort((a, b) => a.start.localeCompare(b.start))
        .slice(0, 8)
        .map((v) => v.id),
    );
    return this.outcome({
      dashboard: {
        date: today,
        units: scope.units,
        visits: {
          total: todayVisits.length,
          done: count(['ready', 'picked_up']),
          inProgress: count(['in_progress']),
          upcoming: count(['scheduled', 'confirmed']),
          cancelled: count(['cancelled']),
        },
        occupancy: capacity ? Math.min(1, booked / capacity) : 0,
        sales: { count: todaySales.length, revenue, ticket: todaySales.length ? Math.round(revenue / todaySales.length) : 0 },
        goal: { monthly: goal, achieved: monthRevenue, ratio: goal ? monthRevenue / goal : 0 },
        daily: [...daily.values()],
        topProducts,
        campaigns,
        next,
        alerts,
      },
    });
  }
}
