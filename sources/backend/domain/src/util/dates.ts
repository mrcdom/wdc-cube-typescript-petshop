/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * API dates, always as local ISO text, without time zone: `YYYY-MM-DD` and `YYYY-MM-DDTHH:MM`. Day
 * arithmetic is done in UTC on the date, so daylight saving time does not get in the way.
 */

const DAY = 86_400_000;

/** Days since 1970-01-01 of an ISO date. */
export function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY);
}

/** ISO date of a number of days since 1970-01-01. */
export function isoOfDay(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

/** Adds days to an ISO date. */
export function addDays(iso: string, days: number): string {
  return isoOfDay(dayNumber(iso) + days);
}

/** Day of the week (0 = Sunday). */
export function weekday(iso: string): number {
  return (dayNumber(iso) + 4) % 7;
}

/** Minutes since midnight of `HH:MM` (or of a date and time). */
export function minutesOf(time: string): number {
  const match = /(\d{2}):(\d{2})$/.exec(time.length > 5 ? time.slice(11, 16) : time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

/** `HH:MM` from minutes since midnight. */
export function timeOf(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** ISO date and time from a date and minutes since midnight. */
export function at(date: string, minutes: number): string {
  return `${date}T${timeOf(minutes)}`;
}

/** Absolute minutes (since 1970) of an ISO date and time, to compare and add. */
export function absMinutes(dateTime: string): number {
  return dayNumber(dateTime) * 1440 + minutesOf(dateTime);
}

/** ISO date and time from absolute minutes. */
export function dateTimeOfAbs(minutes: number): string {
  const day = Math.floor(minutes / 1440);
  return at(isoOfDay(day), minutes - day * 1440);
}

/** Local date and time of now, in ISO without time zone (`YYYY-MM-DDTHH:MM`). */
export function localNow(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Easter Sunday of the year (Meeus/Jones/Butcher algorithm). */
export function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** National holidays of the year (fixed and movable). */
export function nationalHolidays(year: number): string[] {
  const fixed = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map((md) => `${year}-${md}`);
  const e = easter(year);
  const movable = [addDays(e, -48), addDays(e, -47), addDays(e, -2), addDays(e, 60)];
  return [...fixed, ...movable].sort();
}
