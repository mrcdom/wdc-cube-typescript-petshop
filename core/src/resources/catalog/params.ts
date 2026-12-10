/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leitura da consulta (`queryParams` da ação) pelos Resources de catálogo, estoque e fornecedores, com as mesmas
 * respostas das leituras do `Ctx` (`queryId`, `queryChoice`, `unitOf`, `paginate`): 400 para parâmetro fora do
 * formato, 403 para unidade de outro usuário.
 */
import { PAGE_SIZES, type Page, type QueryValue, type SortTerm } from 'petshop-api';
import { badRequest } from '../../http';
import { readSortParam, sortBy, type Sortable } from '../../query';
import { assertUnit, type Caller } from '../../route';

/** Os parâmetros da consulta como o Resource os recebe. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** O texto do parâmetro (o primeiro, se repetido), como `URLSearchParams.get`; ausente = `null`. */
export function queryText(query: QueryParams, name: string): string | null {
  const value = query[name];
  if (value === undefined) return null;
  const first = Array.isArray(value) ? value[0] : value;
  return first === undefined ? null : String(first);
}

/** Id numérico opcional; inválido = 400. */
export function queryIdOf(query: QueryParams, name: string): number | undefined {
  const raw = queryText(query, name);
  if (raw === null || raw === '') return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw badRequest('request.param', { name });
  return Number(raw);
}

/** Escolha fechada opcional; fora da lista = 400. */
export function queryChoiceOf<T extends string>(query: QueryParams, name: string, allowed: readonly T[]): T | undefined {
  const raw = queryText(query, name);
  if (raw === null || raw === '') return undefined;
  if (!allowed.includes(raw as T)) throw badRequest('request.paramChoice', { name, allowed: allowed.join(', ') });
  return raw as T;
}

/** A unidade pedida em `unidade` (ou a primeira do usuário), conferida contra as unidades do usuário. */
export async function queryUnit(caller: Caller, query: QueryParams): Promise<number> {
  const unitId = queryIdOf(query, 'unidade') ?? caller.user.unitIds[0]!;
  await assertUnit(caller, unitId);
  return unitId;
}

/** Ordena e pagina pela consulta (`page`, `size`, `sort`), como `paginate`. */
export function pageOf<T>(query: QueryParams, items: readonly T[], sortable: Sortable<T>, defaults: readonly SortTerm[]): Page<T> {
  const terms = readSortParam(queryText(query, 'sort'), Object.keys(sortable));
  const rawSize = queryText(query, 'size');
  const size = rawSize ? Number(rawSize) : PAGE_SIZES[0];
  if (!(PAGE_SIZES as readonly number[]).includes(size)) throw badRequest('request.pageSize', { sizes: PAGE_SIZES.join(', ') });
  const rawPage = queryText(query, 'page');
  if (rawPage && !/^\d{1,6}$/.test(rawPage)) throw badRequest('request.page');
  const sorted = sortBy(items, terms.length ? terms : defaults, sortable);
  const lastPage = Math.max(0, Math.ceil(sorted.length / size) - 1);
  const page = Math.min(rawPage ? Number(rawPage) : 0, lastPage);
  return { items: sorted.slice(page * size, page * size + size), total: sorted.length, page, size };
}
