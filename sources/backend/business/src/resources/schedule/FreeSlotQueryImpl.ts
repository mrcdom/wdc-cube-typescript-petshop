/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/free-slots` on the server: every 15 minutes, within the unit's opening hours, without conflict (the
 * reception has no conflicts) and after now.
 */
import { FreeSlotQuery, type FreeSlot } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { openHours } from 'petshop-backend-domain';
import { CATEGORY_PROFILE, workUnitOf } from 'petshop-backend-domain';
import { absMinutes, at, dateTimeOfAbs, dayNumber } from 'petshop-backend-domain/util/dates';
import { activeVisitsOf, overlapping, readServices } from './schedule_mapping';
import { requestedUnit } from '../../rest/params';
import { unitById } from '../shared-data';
import { usersOf } from '../shared-data/user_rows';

export class FreeSlotQueryImpl extends ApiImpl<FreeSlotQuery> {
  constructor() {
    super(FreeSlotQuery);
  }

  async execute(action: FreeSlotQuery, session: ServerSession): Promise<FreeSlotQuery.Outcome> {
    const { repo } = session;
    const unitId = await requestedUnit({ repo, user: session.currentUser }, action.unit);
    const date = action.date ?? repo.context.now().slice(0, 10);
    const ids = [...action.services];
    if (ids.some((id) => !Number.isInteger(id))) throw fail(FreeSlotQuery.Errors.ServicesParam, 'schedule.servicesParam');
    const services = await readServices(repo, ids);
    const minutes = services.reduce((sum, s) => sum + s.minutes, 0);
    const profile = CATEGORY_PROFILE[services[0]!.category];
    const onlyId = action.professional;
    const unit = (await unitById(repo, unitId))!;
    const hours = openHours(unit, date);
    if (!hours) return action.outcome({ slots: [] });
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
        if (profile !== 'receptionist' && overlapping(busy, start, start + minutes)) continue;
        slots.push({ professionalId: user.id, professionalName: user.name, start: at(date, t), end: dateTimeOfAbs(start + minutes) });
      }
    }
    return action.outcome({ slots });
  }
}
