/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits` on the server.
 */
import { VisitQuery } from 'petshop-shared-api';
import { VisitCriteria } from 'petshop-backend-domain';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { addDays, dayNumber } from 'petshop-backend-domain/util/dates';
import { visitRow } from '../shared-data';
import { queryDate, queryId, queryText, queryUnit } from '../../rest/params';

/** Largest interval of a schedule query (days). */
const MAX_RANGE_DAYS = 62;

export class VisitQueryResource extends VisitQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitQuery.Outcome> {
    const { repo } = this.deps;
    const user = session.currentUser;
    const q = this.queryParams;
    const unitId = await queryUnit({ repo, user }, q);
    const from = queryDate(q, 'from') ?? repo.context.now().slice(0, 10);
    const to = queryDate(q, 'to') ?? from;
    if (to < from) throw fail(VisitQuery.Errors.RangeOrder, 'schedule.rangeOrder');
    if (dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw fail(VisitQuery.Errors.RangeMax, 'schedule.rangeMax', { days: MAX_RANGE_DAYS });
    // the groomer sees their own schedule
    const professionalId = user.profile === 'groomer' ? user.id : queryId(q, 'professional');
    const category = queryText(q, 'kind');
    const statuses = queryText(q, 'status')?.split(',').filter(Boolean);
    const last = addDays(to, 1);
    const criteria = new VisitCriteria().unitId().eq(unitId).start().ge(from).start().lt(last);
    if (professionalId !== undefined) criteria.professionalId().eq(professionalId);
    const visits = (await repo.visits.list(criteria)).filter((v) => !statuses || statuses.includes(v.status));
    const rows = [];
    for (const v of visits) rows.push(await visitRow(repo, v));
    return this.outcome({
      visits: rows.filter((r) => !category || r.category === category).sort((a, b) => a.start.localeCompare(b.start) || a.professionalId - b.professionalId),
    });
  }
}
