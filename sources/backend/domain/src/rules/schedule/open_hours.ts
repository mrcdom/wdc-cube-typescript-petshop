/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Unit } from 'petshop-shared-api';
import { minutesOf, weekday } from '../../util/dates';

/** Is the unit open on that day? Returns the opening hours in minutes, or `undefined`. */
export function openHours(unit: Unit, date: string): [number, number] | undefined {
  if (unit.holidays.includes(date)) return undefined;
  const hours = unit.hours[weekday(date)];
  return hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : undefined;
}
