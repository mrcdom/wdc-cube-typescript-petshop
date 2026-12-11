/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-framework-domain';
import { fetchByKey } from '../repository_defaults';
import type { Visit } from './visit';
import { VisitCriteria } from './visit_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Visit repository: the framework's `Repository` over the `Visit` bean (wdc-framework-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-framework-domain `Repository`):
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
 */
export interface VisitRepository extends Repository<Visit, VisitCriteria, number> {}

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
