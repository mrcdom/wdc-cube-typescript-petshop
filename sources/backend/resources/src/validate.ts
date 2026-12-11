/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Validated reading of body fields. Each reader throws 422 (`validation`) with a message that
 * names the field (translated into the request language); `undefined` only when the field is optional and absent.
 */
import { invalid } from './http';
import { msg, type FieldLabel, type MessageValue } from './i18n/i18n';

type Body = Record<string, unknown>;

/** The request body as it came: an object whose fields the validators below check (the action's type is the client's). */
export function received(body: object): Body {
  return body as Body;
}

interface Opts {
  /** Required (default: yes). */
  required?: boolean;
  /** Field name for the message (without it, the technical name). */
  label?: FieldLabel;
}

const labelOf = (field: string, opts?: Opts): MessageValue => (opts?.label ? msg(`fields.${opts.label}`) : field);

function missing(body: Body, field: string): boolean {
  return body[field] === undefined || body[field] === null;
}

/** Trimmed text. */
export function str(body: Body, field: string, opts: Opts & { min?: number; max?: number; pattern?: RegExp; required: false }): string | undefined;
export function str(body: Body, field: string, opts?: Opts & { min?: number; max?: number; pattern?: RegExp }): string;
export function str(body: Body, field: string, opts: Opts & { min?: number; max?: number; pattern?: RegExp } = {}): string | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  const value = body[field];
  if (typeof value !== 'string') throw invalid('validate.text', { field: labelOf(field, opts) });
  const text = value.trim();
  if (opts.required !== false && !text && (opts.min ?? 1) > 0) throw invalid('validate.required', { field: labelOf(field, opts) });
  if (opts.min !== undefined && text.length < opts.min) throw invalid('validate.minLength', { field: labelOf(field, opts), min: opts.min });
  if (opts.max !== undefined && text.length > opts.max) throw invalid('validate.maxLength', { field: labelOf(field, opts), max: opts.max });
  if (opts.pattern && text && !opts.pattern.test(text)) throw invalid('validate.format', { field: labelOf(field, opts) });
  return text;
}

/** Integer. */
export function int(body: Body, field: string, opts: Opts & { min?: number; max?: number; required: false }): number | undefined;
export function int(body: Body, field: string, opts?: Opts & { min?: number; max?: number }): number;
export function int(body: Body, field: string, opts: Opts & { min?: number; max?: number } = {}): number | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  const value = body[field];
  if (typeof value !== 'number' || !Number.isInteger(value)) throw invalid('validate.integer', { field: labelOf(field, opts) });
  if (opts.min !== undefined && value < opts.min) throw invalid('validate.min', { field: labelOf(field, opts), min: opts.min });
  if (opts.max !== undefined && value > opts.max) throw invalid('validate.max', { field: labelOf(field, opts), max: opts.max });
  return value;
}

/** Boolean. */
export function bool(body: Body, field: string, opts: Opts & { required: false }): boolean | undefined;
export function bool(body: Body, field: string, opts?: Opts): boolean;
export function bool(body: Body, field: string, opts: Opts = {}): boolean | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  if (typeof body[field] !== 'boolean') throw invalid('validate.boolean', { field: labelOf(field, opts) });
  return body[field];
}

/** Closed choice. */
export function oneOf<T extends string>(body: Body, field: string, allowed: readonly T[], opts: Opts & { required: false }): T | undefined;
export function oneOf<T extends string>(body: Body, field: string, allowed: readonly T[], opts?: Opts): T;
export function oneOf<T extends string>(body: Body, field: string, allowed: readonly T[], opts: Opts = {}): T | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  if (!allowed.includes(body[field] as T)) throw invalid('validate.oneOf', { field: labelOf(field, opts), allowed: allowed.join(', ') });
  return body[field] as T;
}

/** ISO date (`YYYY-MM-DD`), or date and time (`YYYY-MM-DDTHH:MM`) with `time`. */
export function isoDate(body: Body, field: string, opts: Opts & { time?: boolean; required: false }): string | undefined;
export function isoDate(body: Body, field: string, opts?: Opts & { time?: boolean }): string;
export function isoDate(body: Body, field: string, opts: Opts & { time?: boolean } = {}): string | undefined {
  const pattern = opts.time ? /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/;
  const value = opts.required === false ? str(body, field, { ...opts, required: false }) : str(body, field, opts);
  if (value === undefined || value === '') {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  if (!pattern.test(value) || Number.isNaN(Date.parse(opts.time ? `${value}:00Z` : `${value}T00:00:00Z`))) {
    throw invalid(opts.time ? 'validate.dateTime' : 'validate.date', { field: labelOf(field, opts) });
  }
  return value;
}

/** List of integers. */
export function ints(body: Body, field: string, opts: Opts & { min?: number; required: false }): number[] | undefined;
export function ints(body: Body, field: string, opts?: Opts & { min?: number }): number[];
export function ints(body: Body, field: string, opts: Opts & { min?: number } = {}): number[] | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  const value = body[field];
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'number' && Number.isInteger(v)))
    throw invalid('validate.numbers', { field: labelOf(field, opts) });
  if (opts.min !== undefined && value.length < opts.min) throw invalid('validate.minItems', { field: labelOf(field, opts), min: opts.min });
  return value as number[];
}

/** List of strings. */
export function strs(body: Body, field: string, opts: Opts & { required: false }): string[] | undefined;
export function strs(body: Body, field: string, opts?: Opts): string[];
export function strs(body: Body, field: string, opts: Opts = {}): string[] | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid('validate.required', { field: labelOf(field, opts) });
  }
  const value = body[field];
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) throw invalid('validate.texts', { field: labelOf(field, opts) });
  return (value as string[]).map((v) => v.trim()).filter(Boolean);
}

/** Objects (for lists of objects; each item is validated by the caller). */
export function objects(body: Body, field: string, opts: Opts = {}): Body[] {
  const value = body[field];
  if (value === undefined && opts.required === false) return [];
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'object' && v !== null && !Array.isArray(v)))
    throw invalid('validate.objects', { field: labelOf(field, opts) });
  return value as Body[];
}
