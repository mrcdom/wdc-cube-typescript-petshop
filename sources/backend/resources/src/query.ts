/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Ordenação e busca no servidor (para o modo controlado do TDataGrid): `sort=campo:asc,campo2:desc` só com os
 * campos da lista do recurso, `q` sem acento e sem caixa. A paginação pela consulta da ação é `queryPage`
 * (rest/params.ts).
 */
import type { SortTerm } from 'petshop-shared-api';
import { badRequest } from './http';
import { normalize } from 'petshop-backend-domain/util/text';

/** Valor ordenável. */
export type SortValue = string | number | boolean | null | undefined;

/** Campos ordenáveis de um recurso: nome na API → leitura do valor. */
export type Sortable<T> = Record<string, (record: T) => SortValue>;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** Lê `sort`; campo fora da lista ou forma errada = 400. */
export function readSortParam(raw: string | null, allowed: readonly string[]): SortTerm[] {
  if (!raw) return [];
  const terms: SortTerm[] = [];
  for (const part of raw.split(',')) {
    const match = /^([a-zA-Z][a-zA-Z0-9]{0,31}):(asc|desc)$/.exec(part);
    if (!match) throw badRequest('request.sortInvalid', { part });
    if (!allowed.includes(match[1]!)) throw badRequest('request.sortField', { field: match[1]!, allowed: allowed.join(', ') });
    if (!terms.some((t) => t.field === match[1])) terms.push({ field: match[1]!, desc: match[2] === 'desc' });
  }
  return terms;
}

/** Compara dois valores (nulos por último, texto pela ordem do português). */
export function compareValues(a: SortValue, b: SortValue): number {
  const an = a === null || a === undefined || a === '';
  const bn = b === null || b === undefined || b === '';
  if (an || bn) return an === bn ? 0 : an ? 1 : -1;
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b);
  return Number(a) - Number(b);
}

/** Ordena (cópia) pelos termos, com desempate pelo `id`. */
export function sortBy<T>(items: readonly T[], terms: readonly SortTerm[], sortable: Sortable<T>): T[] {
  const getters = terms.map((t) => ({ get: sortable[t.field]!, sign: t.desc ? -1 : 1 }));
  const id = (r: T) => (r as { id?: number }).id ?? 0;
  // pré-calcula as chaves: a comparação de texto com Intl é o custo dominante
  const keyed = items.map((record) => ({ record, keys: getters.map((g) => g.get(record)) }));
  keyed.sort((x, y) => {
    for (let i = 0; i < getters.length; i++) {
      const c = compareValues(x.keys[i], y.keys[i]);
      if (c) return c * getters[i]!.sign;
    }
    return id(x.record) - id(y.record);
  });
  return keyed.map((k) => k.record);
}

const searchCache = new WeakMap<object, string>();

/** Texto de busca normalizado de um registro (em cache enquanto o registro não muda). */
export function searchTextOf<T extends object>(record: T, build: (record: T) => string): string {
  let text = searchCache.get(record);
  if (text === undefined) searchCache.set(record, (text = normalize(build(record))));
  return text;
}

/** Filtro de busca: todas as palavras de `q` aparecem no texto. `undefined` = sem filtro. */
export function textFilter<T extends object>(q: string | null | undefined, build: (record: T) => string): ((record: T) => boolean) | undefined {
  const words = q ? normalize(q).split(' ').filter(Boolean) : [];
  if (!words.length) return undefined;
  return (record) => {
    const text = searchTextOf(record, build);
    return words.every((w) => text.includes(w));
  };
}
