/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits' aggregates (the reports), under the visits' criteria (`VisitConditions`): the counts by day and first
 * service, the service lines by unit, service and size, and the visited pets by breed. `VisitRepositoryImpl` answers
 * them through here, in its request (`SqlReading`).
 */
import type { VisitCriteria, VisitDayCounts, VisitedBreed, VisitServiceLines } from 'petshop-backend-domain';
import { count, inline, Measure, select, sql } from 'wdc-persistence-sql';
import type { SqlReading } from '../base/sql_reading';
import { isoDate } from '../base/sql_values';
import { EN_PET } from '../pet/en_pet';
import { EN_VISIT } from './en_visit';
import { VisitConditions } from './visit_conditions';
import { VisitServiceMapping } from './visit_service_mapping';

/** `serviceLines`' first line as one number: visit key × `LINE_SPAN` + position (a visit has fewer lines). */
const LINE_SPAN = 1_000_000;

/** The visits' aggregates, in a request. */
export class VisitAggregates {
  constructor(private readonly reading: SqlReading) {}

  /** Plain columns grouped by `Select.groupBy` (thousands of groups: `aggregate`'s JSON per group would cost more). */
  async countsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    const t = EN_VISIT.as('v');
    const day = isoDate(t.START);
    const firstService = sql`(SELECT first_vs.service_id FROM visit_services first_vs WHERE first_vs.visit_id = ${t.ID} ORDER BY first_vs.pos LIMIT 1)`;
    const rows = await select(day.as('day'), firstService.as('first_service_id'), count().as('count'))
      .from(t)
      .where(new VisitConditions(t, this.reading.ctx).apply(criteria))
      .groupBy(inline('1'), inline('2'))
      .orderBy(inline('1').asc(), inline('2').asc())
      .fetch(this.reading.executor);
    return rows.map((row) => ({
      day: String(row['day']),
      firstServiceId: row['first_service_id'] == null ? null : Number(row['first_service_id']),
      count: Number(row['count']),
    }));
  }

  async serviceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    const v = EN_VISIT.as('line_visit');
    const p = EN_PET.as('line_pet');
    const rows = await VisitServiceMapping.QUERY.aggregate(
      {
        groupBy: {
          unitId: { over: () => v.UNIT_ID, kind: 'i64' },
          serviceId: { over: (s) => s.SERVICE_ID, kind: 'i64' },
          size: { over: () => p.SIZE, kind: 'str' },
        },
        measures: {
          lines: Measure.count(),
          // the first line in (visit, position) order, as one comparable number
          firstLine: Measure.min((s) => sql`${v.ID}::bigint * ${inline(String(LINE_SPAN))} + ${s.POS}`),
        },
        where: (s, q, ctx) =>
          q.join(v, s.VISIT_ID.eq(v.ID)).join(p, p.ID.eq(v.PET_ID)).where(s.SERVICE_ID.isNotNull(), new VisitConditions(v, ctx).apply(criteria)),
        orderBy: [{ by: 'unitId' }, { by: 'firstLine' }],
      },
      this.reading.options,
    );
    return rows.map((row) => ({
      unitId: Number(row.unitId),
      serviceId: Number(row.serviceId),
      size: String(row.size) as VisitServiceLines['size'],
      lines: Number(row.lines),
      firstVisitId: Math.floor(Number(row.firstLine) / LINE_SPAN),
      firstPosition: Number(row.firstLine) % LINE_SPAN,
    }));
  }

  /** Plain columns grouped by `Select.groupBy` (a join and a distinct count: as fast as the hand-written statement). */
  async visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    const t = EN_VISIT.as('v');
    const p = EN_PET.as('p');
    const rows = await select(p.BREED_ID, sql`count(DISTINCT ${p.ID})`.as('pets'))
      .from(t)
      .join(p, p.ID.eq(t.PET_ID))
      .where(p.BREED_ID.isNotNull(), new VisitConditions(t, this.reading.ctx).apply(criteria))
      .groupBy(p.BREED_ID)
      .orderBy(p.BREED_ID.asc())
      .fetch(this.reading.executor);
    return rows.map((row) => ({ breedId: Number(row['breed_id']), pets: Number(row['pets']) }));
  }
}
