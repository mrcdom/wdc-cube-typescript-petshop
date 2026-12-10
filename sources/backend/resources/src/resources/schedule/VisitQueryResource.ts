/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /agenda` no servidor.
 */
import { VisitQuery } from 'petshop-shared-api';
import { VisitCriteria } from 'petshop-backend-domain';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { addDays, dayNumber } from 'petshop-backend-domain/util/dates';
import { visitRow } from '../shared-data';
import { queryDate, queryId, queryText, queryUnit } from '../../rest/params';

/** Maior intervalo de uma consulta à agenda (dias). */
const MAX_RANGE_DAYS = 62;

export class VisitQueryResource extends VisitQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<VisitQuery.Outcome> {
    const { data } = this.deps;
    const user = session.currentUser;
    const q = this.queryParams;
    const unitId = await queryUnit({ data, user }, q);
    const from = queryDate(q, 'de') ?? data.context.now().slice(0, 10);
    const to = queryDate(q, 'ate') ?? from;
    if (to < from) throw fail(VisitQuery.Errors.RangeOrder, 'schedule.rangeOrder');
    if (dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS) throw fail(VisitQuery.Errors.RangeMax, 'schedule.rangeMax', { days: MAX_RANGE_DAYS });
    // banho e tosa vê a própria agenda
    const professionalId = user.profile === 'banho_tosa' ? user.id : queryId(q, 'profissional');
    const category = queryText(q, 'tipo');
    const statuses = queryText(q, 'situacao')?.split(',').filter(Boolean);
    const last = addDays(to, 1);
    const criteria = new VisitCriteria().unitId().eq(unitId).start().ge(from).start().lt(last);
    if (professionalId !== undefined) criteria.professionalId().eq(professionalId);
    const visits = (await data.visits.list(criteria)).filter((v) => !statuses || statuses.includes(v.status));
    const rows = [];
    for (const v of visits) rows.push(await visitRow(data, v));
    return this.outcome({
      visits: rows.filter((r) => !category || r.category === category).sort((a, b) => a.start.localeCompare(b.start) || a.professionalId - b.professionalId),
    });
  }
}
