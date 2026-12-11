/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access of the schedule to the API: the load (references, visits and reminders), rescheduling and advancing the
 * status. Returns values and does not touch the scope; the presenter decides what to do with them. The only
 * state is the references cache (API data, not screen data; a failure forgets it).
 */
import type { Unit, User, VisitStatus } from '../../../../domain/index';
import { apiSession } from '../../../../infra/index';
import { PetImageGet, ServiceCategoryQuery, UnitQuery, UserQuery, VisitEventCreate, VisitUpdate } from 'petshop-shared-api';
import { queryVisits, type ScheduleQuery, type ServiceCategory, type VisitRow } from './schedule-query';
import { addDays } from './schedule-time';

/** Reference data: changes little, loaded once per screen. */
export interface ScheduleReferences {
  units: Unit[];
  users: User[];
  categories: ServiceCategory[];
}

/** What a load brings. */
export interface ScheduleLoaded {
  query: ScheduleQuery;
  refs: ScheduleReferences;
  visits: VisitRow[];
  reminders: VisitRow[];
}

export class ScheduleData {
  private refs: Promise<ScheduleReferences> | undefined;

  /** References, visits of the query and reminders (scheduled for today and tomorrow), in parallel. */
  async load(query: ScheduleQuery, today: string): Promise<ScheduleLoaded> {
    const [refs, visits, reminders] = await Promise.all([
      this.references(),
      queryVisits(query),
      queryVisits({ unitId: query.unitId, from: today, to: addDays(today, 1), statuses: 'scheduled' }),
    ]);
    return { query, refs, visits, reminders };
  }

  /** Reschedules; returns the visit as the server saved it. */
  async move(id: number, start: string, professionalId: number): Promise<VisitRow> {
    return (await new VisitUpdate().id(id).start(start).professional(professionalId).run(apiSession())).visit;
  }

  /** Advances the status; returns the visit as the server saved it. */
  async advance(id: number, status: VisitStatus): Promise<VisitRow> {
    return (await new VisitEventCreate().id(id).status(status).note('').run(apiSession())).visit;
  }

  /** Address of the pet's photo. */
  photoUrl(petId: number): string {
    return new PetImageGet().id(petId).url(apiSession());
  }

  private references(): Promise<ScheduleReferences> {
    if (!this.refs) {
      const session = apiSession();
      this.refs = Promise.all([new UnitQuery().run(session), new UserQuery().run(session), new ServiceCategoryQuery().run(session)]).then(
        ([{ units }, { users }, { categories }]) => ({ units, users, categories }),
      );
      this.refs.catch(() => (this.refs = undefined));
    }
    return this.refs;
  }
}
