/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Mensagens da API em pt-BR (a base). Os outros idiomas têm a mesma forma (`satisfies Messages`), e o
 * compilador aponta a chave que faltar. Formato ICU MessageFormat (`{valor}`, `{n, plural, ...}`).
 */
import { apiPtBR } from './api/pt-BR';
import { fieldsPtBR } from './fields/pt-BR';
import { subjectsPtBR } from './subjects/pt-BR';

export const ptBR = {
  ...apiPtBR,
  fields: fieldsPtBR,
  ...subjectsPtBR,
};

/** A forma do catálogo: as mesmas chaves, com textos quaisquer. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };

/** O catálogo de um idioma. */
export type Messages = Shape<typeof ptBR>;
