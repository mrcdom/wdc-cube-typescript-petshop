/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * API messages in pt-BR (the base). The other languages have the same shape (`satisfies Messages`), and the
 * compiler points out any missing key. ICU MessageFormat format (`{value}`, `{n, plural, ...}`).
 */
import { apiPtBR } from './api/pt-BR';
import { fieldsPtBR } from './fields/pt-BR';
import { subjectsPtBR } from './subjects/pt-BR';

export const ptBR = {
  ...apiPtBR,
  fields: fieldsPtBR,
  ...subjectsPtBR,
};

/** The catalog's shape: the same keys, with any texts. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };

/** A language's catalog. */
export type Messages = Shape<typeof ptBR>;
