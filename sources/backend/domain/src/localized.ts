/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Translatable data: the catalog text fields (product, service, breed, category, campaign names...) have one column
 * per language. The field's column (`name`) is English, the default; next to it are the other languages' columns
 * (`name_pt`, `name_it`), optional.
 *
 * The services do not know about this: the repositories' mappings read the field already in the language (the
 * language's column, if it has a value; otherwise the default: `localizedValue` in memory, `COALESCE` in SQL) and
 * without the extra columns. A write goes to the request language's column (`columnOf`); in a new record, the text
 * also counts for the default, so the other languages do not see it empty.
 */
import type { Locale } from './locale';
import type { CollectionName } from './schema';

/** The translatable fields of each collection (text, or a list of texts); `list[].field` is the field of each item. */
export const TRANSLATABLE: Partial<Record<CollectionName, readonly string[]>> = {
  species: ['name'],
  breeds: ['name', 'group'],
  pets: ['coat', 'allergies'],
  vaccines: ['name'],
  medical_notes: ['html'],
  services: ['name'],
  visits: ['notes', 'events[].note'],
  categories: ['name', 'attributes'],
  products: ['name', 'line'],
  campaigns: ['title', 'html'],
  cash_registers: ['movements[].note'],
};

/** Column suffix of each language; the default has none (it is the field's own column). */
const SUFFIX: Record<Locale, string | undefined> = { 'en-US': undefined, 'pt-BR': 'pt', 'it-IT': 'it' };

/** The column name of a field in a language. */
export function columnOf(field: string, locale: Locale): string {
  const suffix = SUFFIX[locale];
  return suffix ? `${field}_${suffix}` : field;
}

/** The translation columns of a field (`name_pt`, `name_it`). */
export type TranslationColumns<T, K extends keyof T & string> = { [P in K as `${P}_${'pt' | 'it'}`]?: T[P] };

/** A record with the translation columns of the `K` fields. */
export type WithTranslations<T, K extends keyof T & string> = T & TranslationColumns<T, K>;

const filled = (value: unknown) => value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);

/** The value of a stored record's field, in the language (its column, if filled; otherwise the default). */
export function localizedValue(record: object, field: string, locale: Locale): unknown {
  const row = record as Record<string, unknown>;
  const own = row[columnOf(field, locale)];
  return filled(own) ? own : row[field];
}
