/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { User } from 'petshop-shared-api';
import { dayNumber } from '../../util/dates';

/** Unit where the professional works on a given day (those with two alternate). */
export function workUnitOf(user: User, date: string): number {
  return user.unitIds[dayNumber(date) % user.unitIds.length]!;
}
