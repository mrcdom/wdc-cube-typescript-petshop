/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Translatable columns (`name`, `name_pt`, `name_it`): `translated` is the read expression in the query's language
 * (`COALESCE(NULLIF(name_pt, ''), name)`); `translatedOf` reads a derived column (a sort key, a search text the
 * database generates) in the language; `setCollated` writes a text's stored sort key. The write of a translatable text
 * in the request's language is the repositories' (`SqlRepositoryBase.setTranslated`: the rules of `localized.ts`).
 */
import { sql, type Column, type ColumnSetter, type Field, type QueryContext } from 'wdc-persistence-sql';
import { collatedValue } from '../table/collated';

/** The three columns of a translatable text: the default (English) and the languages' (null where not translated). */
export type TranslatedColumns = readonly [Column<string> | Column<string | null>, Column<string | null>, Column<string | null>];

/** The stored derived columns a text column writes: its sort key (`table/collated.ts`). */
export interface CollatedColumns {
  readonly sort?: Column<string | null>;
}

/** The derived columns of each of a translatable text's columns (the default, then the languages'). */
export type TranslatedCollated = readonly [CollatedColumns, CollatedColumns, CollatedColumns];

/**
 * A translatable text read in the query's language: the language's column when filled, otherwise the default one.
 * Compared the same way by the criteria (`CriterionTranslator.translate(translated(...), criterion)`).
 */
export function translated([base, pt, it]: TranslatedColumns, ctx: QueryContext): Field<string | null> {
  const { locale } = ctx.ambient;
  const own = locale === 'pt-BR' ? pt : locale === 'it-IT' ? it : undefined;
  return own ? sql<string>`COALESCE(NULLIF(${own}, ''), ${base})` : base;
}

/**
 * A stored value derived from a translatable text (its sort key or search text: `NULL` where the text is empty) in
 * the query's language: the language's when there is one, otherwise the default's, as `translated` reads the text.
 */
export function translatedOf([base, pt, it]: TranslatedColumns, ctx: QueryContext): Field<string | null> {
  const { locale } = ctx.ambient;
  const own = locale === 'pt-BR' ? pt : locale === 'it-IT' ? it : undefined;
  return own ? sql<string>`COALESCE(${own}, ${base})` : base;
}

/** Writes a text's stored sort key (`NULL` for an empty text), with the text. */
export function setCollated(step: ColumnSetter, columns: CollatedColumns, value: string | null | undefined): void {
  if (columns.sort) step.set(columns.sort, collatedValue('sort', value));
}
