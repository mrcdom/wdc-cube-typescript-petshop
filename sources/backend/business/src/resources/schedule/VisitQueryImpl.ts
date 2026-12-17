/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits` on the server.
 */
import { VisitQuery } from 'petshop-shared-api';
import { VisitCriteria, VisitOrderBy } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { addDays, dayNumber } from 'petshop-backend-domain/util/dates';
import { visitRows } from '../shared-data';
import { requestedUnit } from '../../rest/params';

/** Largest interval of a schedule query (days). */
const MAX_RANGE_DAYS = 62;

export class VisitQueryImpl extends ApiImpl<VisitQuery> {
  constructor() {
    super(VisitQuery);
  }

  async execute(action: VisitQuery, session: ServerSession): Promise<VisitQuery.Outcome> {
    const { repo } = session;
    const user = session.currentUser;
    const unitId = await requestedUnit({ repo, user }, action.unit);
    const from = action.from ?? repo.context.now().slice(0, 10);
    const to = action.to ?? from;
    if (to < from) throw fail(VisitQuery.Errors.RangeOrder, 'schedule.rangeOrder');
    if (dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw fail(VisitQuery.Errors.RangeMax, 'schedule.rangeMax', { days: MAX_RANGE_DAYS });
    // the groomer sees their own schedule
    const professionalId = user.profile === 'groomer' ? user.id : action.professional;
    const category = action.category;
    const statuses = action.statuses;
    const last = addDays(to, 1);
    // the schedule's order: by start, then by professional (ties by key)
    const criteria = new VisitCriteria().unitId().eq(unitId).start().ge(from).start().lt(last).withOrderBy(VisitOrderBy.BY_START);
    if (professionalId !== undefined) criteria.professionalId().eq(professionalId);
    if (statuses?.length === 0) return action.outcome({ visits: [] });
    if (statuses) criteria.status().in([...statuses]);
    // the category is the first service's: filtered on the rows
    const rows = await visitRows(repo, criteria);
    return action.outcome({ visits: category ? rows.filter((r) => r.category === category) : rows });
  }
}
