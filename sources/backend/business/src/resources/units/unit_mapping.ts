/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `units` subject, used by more than one implementation: finding the unit and the user
 * (404), reading hours, holidays, units and password from the body (422 with the usual messages). What belongs to a
 * single action stays in its implementation.
 */
import { UnitErrors, type Unit, type User } from 'petshop-shared-api';
import { invalid } from '../../http';
import type { Caller } from '../../rest/params';
import { ints, isoDate, str } from '../../validate';
import { fail } from '../../rest/resource';
import { unitById, userById } from '../shared-data';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The unit; otherwise, 404. */
export async function findUnit(caller: Caller, id: number): Promise<Unit> {
  const unit = await unitById(caller.repo, id);
  if (!unit) throw fail(UnitErrors.UnitNotFound, 'notFound.unit');
  return unit;
}

/** The user; otherwise, 404. */
export async function findUser(caller: Caller, id: number): Promise<User> {
  const user = await userById(caller.repo, id);
  if (!user) throw fail(UnitErrors.UserNotFound, 'notFound.user');
  return user;
}

/** Weekly hours: 7 days, each `null` (closed) or `[start, end]` with start before end. */
export function readHours(value: unknown): Unit['hours'] {
  if (!Array.isArray(value) || value.length !== 7) throw invalid('units.hoursWeek');
  return value.map((day, i) => {
    if (day === null) return null;
    if (!Array.isArray(day) || day.length !== 2 || !day.every((t) => typeof t === 'string' && TIME.test(t)) || day[0] >= day[1]) {
      throw invalid('units.hoursDay', { day: i });
    }
    return [day[0], day[1]] as [string, string];
  });
}

/** Holidays: ISO dates, without repetition, in order. */
export function readHolidays(value: unknown): string[] {
  if (!Array.isArray(value)) throw invalid('units.holidaysList');
  return [...new Set(value.map((h: unknown) => isoDate({ h }, 'h', { label: 'holiday' })))].sort();
}

/** The user's units: at least one, all existing, without repetition. */
export async function readUnitIds(caller: Caller, body: Record<string, unknown>): Promise<number[]> {
  const unitIds = [...new Set(ints(body, 'unitIds', { label: 'units', min: 1 }))];
  // prettier-ignore
  for (const id of unitIds) if (!(await caller.repo.units.fetchById(id))) throw invalid('units.unitMissing', { id });

  return unitIds;
}

/** Optional password (6 to 64 characters). */
export function readPassword(body: Record<string, unknown>): string | undefined {
  return str(body, 'password', { label: 'password', required: false, min: 6, max: 64 });
}
