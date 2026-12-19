/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The visits' aggregates over the index (`SearchAnalytics`'s visit reads), each one `aggregate` answering what the
 * SQL repository's answers for the same criteria: by day and first service; over the nested service lines by unit,
 * service and the pet's size; the distinct pets per breed. The rows come back in SQL's order, sorted here.
 */
import type { VisitCriteria, VisitDayCounts, VisitedBreed, VisitServiceLines } from 'petshop-backend-domain';
import type { AnimalSize } from 'petshop-shared-api';
import { Group, Measure } from 'wdc-persistence-domain';
import type { DocQuery } from 'wdc-persistence-elastic';
import { LINE_SPAN } from '../sale/sale_documents';
import { VisitConditions } from '../visit/visit_conditions';
import type { VisitDocument } from '../visit/visit_document';
import { BOUNDS, num } from './aggregate_bounds';

/** The visits' aggregates over their documents. */
export class VisitIndexAggregates {
  readonly #where: VisitConditions;

  constructor(readonly visits: DocQuery<VisitDocument>) {
    this.#where = new VisitConditions(visits);
  }

  async countsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    const rows = await this.visits.aggregate(
      {
        groupBy: { day: Group.day('day'), firstServiceId: 'firstServiceId' },
        measures: { count: Measure.count() },
        where: this.#where.apply(criteria),
      },
      { groupsPerKey: { firstServiceId: BOUNDS.firstServiceId } },
    );
    // by day, then service, `null` last
    const serviceKey = (id: number | null) => (id === null ? Infinity : id);
    return rows
      .map((row) => ({
        day: String(row.day).slice(0, 10),
        firstServiceId: row.firstServiceId === null ? null : num(row.firstServiceId),
        count: num(row.count),
      }))
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : serviceKey(a.firstServiceId) - serviceKey(b.firstServiceId)));
  }

  async serviceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    const rows = await this.visits.aggregate({
      groupBy: { unitId: 'services.unitId', serviceId: 'services.serviceId', size: 'services.petSize' },
      measures: { lines: Measure.count(), firstLine: Measure.min('services.line') },
      where: this.#where.apply(criteria),
    });
    return (
      rows
        // lines without a service, and visits whose pet is gone (no size), are left out, as SQL's joins leave them
        .filter((row) => row.serviceId !== null && row.size !== null)
        .map((row) => {
          const firstLine = num(row.firstLine);
          return {
            unitId: num(row.unitId),
            serviceId: num(row.serviceId),
            size: String(row.size) as AnimalSize,
            lines: num(row.lines),
            firstVisitId: Math.floor(firstLine / LINE_SPAN),
            firstPosition: firstLine % LINE_SPAN,
          };
        })
        .sort((a, b) => a.unitId - b.unitId || a.firstVisitId - b.firstVisitId || a.firstPosition - b.firstPosition)
    );
  }

  async visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    const rows = await this.visits.aggregate(
      {
        groupBy: { breedId: 'breedId' },
        measures: { pets: Measure.countDistinct('petId') },
        where: this.#where.apply(criteria),
      },
      { groupsPerKey: { breedId: BOUNDS.breedId } },
    );
    return rows
      .filter((row) => row.breedId !== null)
      .map((row) => ({ breedId: num(row.breedId), pets: num(row.pets) }))
      .sort((a, b) => a.breedId - b.breedId);
  }
}
