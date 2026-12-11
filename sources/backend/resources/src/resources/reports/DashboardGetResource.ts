/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /dashboard` on the server: the day's indicators (visits, occupancy, sales), the month's goal, the daily series
 * of the period, the best-selling products, the campaigns with a banner, the upcoming visits and the stock alerts.
 * The sales are summed by the repository (`SaleRepository.totalsByDay`, `productTotals`); the day's visits, the next
 * ones, the professionals and the campaigns are small projections.
 */
import { DashboardGet } from 'petshop-shared-api';
import { CampaignCriteria, ProductCriteria, StockLevelCriteria, UserCriteria, VisitCriteria } from 'petshop-backend-domain';
import { Translator } from '../../i18n/i18n';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { openHours } from 'petshop-backend-domain';
import { CATEGORY_PROFILE, workUnitOf } from 'petshop-backend-domain';
import { absMinutes, addDays, dayNumber, isoOfDay, minutesOf } from 'petshop-backend-domain/util/dates';
import { memo, serviceList, unitsById, visitRowsOf } from '../shared-data';
import { usersOf } from '../shared-data/user_rows';
import { paidSales, productSums, scopeOf, visitsBetween, type ReportContext } from './report_mapping';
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
    // the paid sales per day (one aggregate from the earlier of the period's and the month's start): today's, the
    // month's and the period's daily series
    const monthStart = `${today.slice(0, 8)}01`;
    const days = await repo.sales.totalsByDay(paidSales(scope, monthStart < scope.from ? monthStart : scope.from));
    let todayCount = 0;
    let revenue = 0;
    let monthRevenue = 0;
    const goal = units.reduce((s, u) => s + u.monthlyGoal, 0);
    const daily = new Map<string, { date: string; revenue: number; count: number }>();
    for (let d = dayNumber(scope.from); d <= dayNumber(scope.to); d++) daily.set(isoOfDay(d), { date: isoOfDay(d), revenue: 0, count: 0 });
    for (const t of days) {
      if (t.day === today) {
        todayCount += t.count;
        revenue += t.total;
      }
      if (t.day >= monthStart) monthRevenue += t.total;
      if (t.day < scope.from) continue;
      const row = daily.get(t.day)!;
      row.revenue += t.total;
      row.count += t.count;
    }
    const top = new Map<number, { quantity: number; revenue: number }>();
    for (const [id, sums] of await productSums(ctx, scope, paidSales(scope))) top.set(id, { quantity: sums.quantity, revenue: sums.revenue });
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
    // after today = from the next day on (starts have minutes; no text sentinel, which SQL rejects): the upcoming
    // ones only, with just what the choice reads, unit by unit in key order (the order the ties keep)
    const upcoming = await Promise.all(
      scope.units.map((u) =>
        fetchAll(
          repo.visits,
          new VisitCriteria()
            .unitId()
            .eq(u)
            .start()
            .ge(addDays(today, 1))
            .status()
            .in(['scheduled', 'confirmed'])
            .withProjection({ id: PV.i64, start: PV.str, status: 'scheduled' }),
        ),
      ),
    );
    const later = upcoming.flat().map((v) => ({ id: v.id!, start: v.start!, status: v.status! }));
    const next = await visitRowsOf(
      repo,
      todayVisits
        .map((v) => ({ id: v.id, start: v.start, status: v.status }))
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
        sales: { count: todayCount, revenue, ticket: todayCount ? Math.round(revenue / todayCount) : 0 },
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
