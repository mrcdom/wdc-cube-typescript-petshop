/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Visit } from './visit';
import { VisitCriteria } from './visit_criteria';
import type { VisitDayCounts } from './visit_day_counts';
import type { VisitServiceLines } from './visit_service_lines';
import type { VisitedBreed } from './visited_breed';

const PV = ProjectionValues.INSTANCE;

/**
 * The Visit repository: the framework's `Repository` over the `Visit` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The services and the events are owned lists (`visit_services`, `visit_events`), written in cascade: the services
 *   are rewritten when projected and changed; the events are compared by position (the timeline only grows): the
 *   changed ones are updated (the note in the request's language column), the new ones inserted (`noteTexts`: the
 *   three columns), the missing ones deleted.
 * - Relations: `unit`, `pet`, `professional` (a user), `services[].service`, `events[].user`.
 * - `delete` refuses criteria without any criterion; the owned lists go along.
 * - Aggregates (`countsByDay`, `serviceLines`, `visitedPetsByBreed`): INTERNAL reads for the reports, one statement
 *   each over the visits that match (the criteria's projection and order are ignored), without the `RowCap` (one
 *   entry per group).
 */
export interface VisitRepository extends Repository<Visit, VisitCriteria, number> {
  /** The visits per day and first service (count), ordered by day, then service (`null` last). */
  countsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]>;
  /**
   * The service lines per unit, service and the pet's size (lines), ordered by unit, then by the group's first line in
   * the unit (`firstVisitId`, `firstPosition`). Lines without a service, and visits whose pet is gone, are left out.
   */
  serviceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]>;
  /** The different pets of the visits, per breed (pets without a breed, or gone, are left out), ordered by breed. */
  visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]>;
}

/** The defaults of `VisitRepository` (the Java interface's default methods): the implementations delegate to them. */
export const VisitRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Visit {
    return {
      id: PV.i64,
      unit: { id: PV.i64 },
      pet: { id: PV.i64 },
      professional: { id: PV.i64 },
      start: PV.str,
      end: PV.str,
      status: 'scheduled',
      notes: PV.str,
    };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: VisitRepository, id: number | null | undefined, projection?: Visit | null): Promise<Visit | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new VisitCriteria().visitId().eq(id), projection);
  },
} as const;
