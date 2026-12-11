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
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findUnit, readHolidays, readHours } from './unit_mapping';
import { unitById } from '../shared-data';
import type { Unit } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

export class UnitUpdateResource extends UnitUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UnitUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const id = pathId(this.pathParams['id']);
    const body = objectBody(this.body);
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
    return this.outcome({ unit: (await unitById(caller.repo, unit.id))! });
  }
}
