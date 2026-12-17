/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /units/:id` on the server: changes the name, hours, holidays and goal of one of the user's units (the
 * `manager` profile was already checked by the router or the guard, from `UnitUpdate.profiles`).
 *
 * The order of the checks is the response the person sees: id (404), body (400), unit exists (404), belongs to the
 * user (403), and only then the fields (422).
 */
import { UnitUpdate } from 'petshop-shared-api';
import { int, str } from '../../validate';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findUnit, readHolidays, readHours } from './unit_mapping';
import { unitById } from '../shared-data';
import type { Unit } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export class UnitUpdateImpl extends ApiImpl<UnitUpdate> {
  constructor() {
    super(UnitUpdate);
  }

  async execute(action: UnitUpdate, session: ServerSession): Promise<UnitUpdate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const id = action.id;
    const body = action.fields;
    const unit = await findUnit(caller, id);
    if (!caller.user.unitIds.includes(unit.id)) throw fail(UnitUpdate.Errors.NotYourUnit, 'request.notYourUnit');
    // absent fields stay as they are
    const holidays = body['holidays'] === undefined ? unit.holidays : readHolidays(body['holidays']);
    const changes: Unit = {
      id: unit.id,
      name: str(body, 'name', { label: 'name', required: false, max: 40 }) ?? unit.name,
      hours: body['hours'] === undefined ? unit.hours : readHours(body['hours']),
      holidays,
      monthlyGoal: int(body, 'monthlyGoal', { label: 'monthlyGoal', required: false, min: 0 }) ?? unit.monthlyGoal,
    };
    // the projection: the fields that can change; written only those that did
    await caller.repo.units.update(changes, unit, { name: PV.str, hours: [], holidays: [], monthlyGoal: PV.i32 });
    return action.outcome({ unit: (await unitById(caller.repo, unit.id))! });
  }
}
