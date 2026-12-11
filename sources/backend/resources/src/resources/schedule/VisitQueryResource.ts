/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits` on the server.
 */
import { VisitQuery, type VisitStatus } from 'petshop-shared-api';
import { VisitCriteria, VisitOrderBy } from 'petshop-backend-domain';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { addDays, dayNumber } from 'petshop-backend-domain/util/dates';
import { visitRows } from '../shared-data';
import { requestedUnit } from '../../rest/params';

/** Largest interval of a schedule query (days). */
const MAX_RANGE_DAYS = 62;

export class VisitQueryResource extends VisitQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitQuery.Outcome> {
    const { repo } = this.deps;
    const user = session.currentUser;
    const unitId = await requestedUnit({ repo, user }, this.unit);
    const from = this.from ?? repo.context.now().slice(0, 10);
    const to = this.to ?? from;
    if (to < from) throw fail(VisitQuery.Errors.RangeOrder, 'schedule.rangeOrder');
    if (dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw fail(VisitQuery.Errors.RangeMax, 'schedule.rangeMax', { days: MAX_RANGE_DAYS });
    // the groomer sees their own schedule
    const professionalId = user.profile === 'groomer' ? user.id : this.professional;
    const category = this.category;
    const statuses = this.statuses;
    const last = addDays(to, 1);
    // the schedule's order: by start, then by professional (ties by key)
    const criteria = new VisitCriteria().unitId().eq(unitId).start().ge(from).start().lt(last).withOrderBy(VisitOrderBy.BY_START);
    if (professionalId !== undefined) criteria.professionalId().eq(professionalId);
    if (statuses?.length === 0) return this.outcome({ visits: [] });
    if (statuses) criteria.status().in([...statuses]);
    // the category is the first service's: filtered on the rows
    const rows = await visitRows(repo, criteria);
    return this.outcome({ visits: category ? rows.filter((r) => r.category === category) : rows });
  }
}
