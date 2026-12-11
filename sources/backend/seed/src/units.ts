/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The four units of the (fictional) "Patas & Cia" chain, with national and municipal holidays.
 */
import type { Unit } from 'petshop-shared-api';
import { nationalHolidays } from 'petshop-backend-domain/util/dates';

const WEEK: Unit['hours'] = [null, ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '14:00']];

/** Municipal holiday of each unit (month-day). */
const LOCAL_HOLIDAYS: Record<number, string[]> = { 1: ['01-25'], 2: ['07-14'], 3: ['09-08'], 4: ['12-08'] };

/** The units (ids 1 to 4), without holidays (the holidays depend on the anchor date: {@link unitsFor}). */
export const UNITS: readonly Unit[] = [
  { id: 1, name: 'São Paulo', city: 'São Paulo', state: 'SP', lat: -23.55, long: -46.63, hours: WEEK, holidays: [], monthlyGoal: 18_000_000 },
  { id: 2, name: 'Campinas', city: 'Campinas', state: 'SP', lat: -22.91, long: -47.06, hours: WEEK, holidays: [], monthlyGoal: 9_000_000 },
  { id: 3, name: 'Curitiba', city: 'Curitiba', state: 'PR', lat: -25.43, long: -49.27, hours: WEEK, holidays: [], monthlyGoal: 11_000_000 },
  { id: 4, name: 'Belo Horizonte', city: 'Belo Horizonte', state: 'MG', lat: -19.92, long: -43.94, hours: WEEK, holidays: [], monthlyGoal: 10_000_000 },
];

/** The units with the holidays from the year before to the year after the anchor date. */
export function unitsFor(anchor: string): Unit[] {
  const year = Number(anchor.slice(0, 4));
  return UNITS.map((unit) => {
    const holidays: string[] = [];
    for (const y of [year - 1, year, year + 1]) {
      holidays.push(...nationalHolidays(y), ...LOCAL_HOLIDAYS[unit.id]!.map((md) => `${y}-${md}`));
    }
    return { ...unit, hours: unit.hours.map((h) => (h ? [h[0], h[1]] : null)), holidays: [...new Set(holidays)].sort() };
  });
}
