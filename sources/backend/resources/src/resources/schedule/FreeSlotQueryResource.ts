/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/free-slots` on the server: every 15 minutes, within the unit's opening hours, without conflict (the
 * reception has no conflicts) and after now.
 */
import { FreeSlotQuery, type FreeSlot } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { openHours } from 'petshop-backend-domain';
import { CATEGORY_PROFILE, workUnitOf } from 'petshop-backend-domain';
import { absMinutes, at, dateTimeOfAbs, dayNumber } from 'petshop-backend-domain/util/dates';
import { activeVisitsOf, overlapping, readServices } from './schedule_mapping';
import { queryDate, queryId, queryText, queryUnit } from '../../rest/params';
import { unitById } from '../shared-data';
import { usersOf } from '../shared-data/user_rows';

export class FreeSlotQueryResource extends FreeSlotQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<FreeSlotQuery.Outcome> {
    const { repo } = this.deps;
    const q = this.queryParams;
    const unitId = await queryUnit({ repo, user: session.currentUser }, q);
    const date = queryDate(q, 'date') ?? repo.context.now().slice(0, 10);
    const ids = (queryText(q, 'services') ?? '').split(',').filter(Boolean).map(Number);
    if (ids.some((id) => !Number.isInteger(id))) throw fail(FreeSlotQuery.Errors.ServicesParam, 'schedule.servicesParam');
    const services = await readServices(repo, ids);
    const minutes = services.reduce((sum, s) => sum + s.minutes, 0);
    const profile = CATEGORY_PROFILE[services[0]!.category];
    const onlyId = queryId(q, 'professional');
    const unit = (await unitById(repo, unitId))!;
    const hours = openHours(unit, date);
    if (!hours) return this.outcome({ slots: [] });
    const dayStart = dayNumber(date) * 1440;
    const now = absMinutes(repo.context.now());
    const slots: FreeSlot[] = [];
    const users = new UserCriteria().profile().eq(profile).unitId().eq(unitId);
    if (onlyId !== undefined) users.userId().eq(onlyId);
    for (const user of await usersOf(repo, users)) {
      if (workUnitOf(user, date) !== unitId) continue;
      const busy = profile !== 'receptionist' ? await activeVisitsOf(repo, user.id) : [];
      for (let t = hours[0]; t + minutes <= hours[1]; t += 15) {
        const start = dayStart + t;
        if (start <= now) continue;
        if (profile !== 'receptionist' && (await overlapping(repo, busy, start, start + minutes))) continue;
        slots.push({ professionalId: user.id, professionalName: user.name, start: at(date, t), end: dateTimeOfAbs(start + minutes) });
      }
    }
    return this.outcome({ slots });
  }
}
