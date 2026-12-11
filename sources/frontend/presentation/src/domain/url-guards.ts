/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Read guards for the address parameters. The address is outside input: anyone edits the
 * bar, and an old link brings values that are no longer valid (rule 10 of the architecture). Each read
 * returns a usable value; the garbage leaves the address on the next write, because the keys publish
 * only what they read.
 */
import { PAGE_SIZES, type PageSize, type SortTerm } from 'petshop-shared-api';

/** Largest page accepted in the address. */
export const MAX_PAGE = 10_000;

/** Positive integer id, or `undefined`. */
export function readId(raw: string | undefined): number | undefined {
  if (raw === undefined || !/^\d{1,9}$/.test(raw)) return undefined;
  const id = Number(raw);
  return id > 0 ? id : undefined;
}

/** Page from 1, with floor and ceiling; default 1. */
export function readPage(raw: string | undefined, max = MAX_PAGE): number {
  if (raw === undefined || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.min(Math.max(Number(raw), 1), max);
}

/** Wizard step (1 to `max`); default 1. */
export function readStep(raw: string | undefined, max: number): number {
  return readPage(raw, max);
}

/** Rows per page, among the accepted ones ({@link PAGE_SIZES}); default the first. */
export function readPageSize(raw: string | undefined): PageSize {
  const size = Number(raw);
  return (PAGE_SIZES as readonly number[]).includes(size) ? (size as PageSize) : PAGE_SIZES[0];
}

/** Trimmed free text, with a maximum length; empty becomes `undefined`. */
export function readText(raw: string | undefined, max = 80): string | undefined {
  const text = raw?.trim().slice(0, max);
  return text ? text : undefined;
}

const CODE = /^[a-z0-9][a-z0-9_-]{0,31}$/;

/** Short code (`[a-z0-9_-]`, up to 32), or `undefined`. For a vocabulary still open. */
export function readCode(raw: string | undefined): string | undefined {
  return raw !== undefined && CODE.test(raw) ? raw : undefined;
}

/** List of comma-separated codes, without repeats, with a ceiling. */
export function readCodes(raw: string | undefined, max = 12): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(',').filter((code) => CODE.test(code)))].slice(0, max);
}

/** List of comma-separated ids, without repeats, with a ceiling. */
export function readIds(raw: string | undefined, max = 20): number[] {
  if (!raw) return [];
  const ids = raw
    .split(',')
    .map((part) => readId(part))
    .filter((id): id is number => id !== undefined);
  return [...new Set(ids)].slice(0, max);
}

/** Closed choice: only the values of the list; otherwise `undefined`. */
export function readChoice<T extends string>(raw: string | undefined, allowed: readonly T[]): T | undefined {
  return allowed.includes(raw as T) ? (raw as T) : undefined;
}

/** Valid ISO date (`YYYY-MM-DD`), or `undefined`. */
export function readIsoDate(raw: string | undefined): string | undefined {
  if (raw === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const date = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(raw) ? raw : undefined;
}

/** ISO date and time without a time zone (`YYYY-MM-DDTHH:MM`), or `undefined`. */
export function readIsoDateTime(raw: string | undefined): string | undefined {
  if (raw === undefined || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return undefined;
  const [day, time] = raw.split('T') as [string, string];
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return readIsoDate(day) && hours < 24 && minutes < 60 ? raw : undefined;
}

/** Logical flag: `1`/`true` turns it on; the rest (and absence) turns it off. */
export function readFlag(raw: string | undefined): boolean {
  return raw === '1' || raw === 'true';
}

/** Numeric range. */
export interface NumberRange {
  /** Start. */
  min: number;
  /** End (greater than or equal to the start). */
  max: number;
}

/** Range `a..b` of non-negative numbers, or `undefined`. */
export function readRange(raw: string | undefined): NumberRange | undefined {
  const match = raw === undefined ? null : /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
  if (!match) return undefined;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return min <= max ? { min, max } : undefined;
}

/** Writes the range as `a..b`. */
export function writeRange(range: NumberRange | undefined): string | undefined {
  return range ? `${range.min}..${range.max}` : undefined;
}

/**
 * Sorting `field:asc,field2:desc`. With `allowed`, only the fields of the list (the columns the table
 * actually sorts); without it, only the shape is checked.
 */
export function readSort(raw: string | undefined, allowed?: readonly string[]): SortTerm[] {
  if (!raw) return [];
  const terms: SortTerm[] = [];
  for (const part of raw.split(',').slice(0, 4)) {
    const match = /^([a-zA-Z][a-zA-Z0-9]{0,31}):(asc|desc)$/.exec(part);
    if (!match) continue;
    const field = match[1]!;
    if (allowed && !allowed.includes(field)) continue;
    if (terms.some((term) => term.field === field)) continue;
    terms.push({ field, desc: match[2] === 'desc' });
  }
  return terms;
}

/** Writes the sorting; empty becomes `undefined` (out of the address). */
export function writeSort(terms: readonly SortTerm[]): string | undefined {
  return terms.length ? terms.map((term) => `${term.field}:${term.desc ? 'desc' : 'asc'}`).join(',') : undefined;
}

/** Writes a list; empty becomes `undefined`. */
export function writeList(values: readonly (string | number)[]): string | undefined {
  return values.length ? values.join(',') : undefined;
}

/**
 * Destination stored for after sign-in (`next`): the shape of an intent of the application itself
 * (`/store/schedule?aga=...`), never an outside address.
 */
export function readNext(raw: string | undefined): string | undefined {
  if (raw === undefined || raw.length > 2000) return undefined;
  return /^\/?[a-z0-9-]+(\/[a-z0-9-]+)*(\?[^#\s]*)?$/.test(raw) ? raw : undefined;
}
