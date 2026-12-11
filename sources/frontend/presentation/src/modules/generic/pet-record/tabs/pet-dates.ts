/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Dates of the pet record: the registration keeps ISO text (`YYYY-MM-DD`); the date fields work with a
 * local `Date`. The conversion lives in a single place, in the presentation (rule 13), at local noon, so that a
 * time zone does not change the day.
 */

/** Local `Date` of the ISO date, or `null`. */
export function dateOfIso(iso: string | null | undefined): Date | null {
  return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(`${iso.slice(0, 10)}T12:00:00`) : null;
}

/** ISO date (`YYYY-MM-DD`) of the local day of the `Date`. */
export function isoOfDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
