/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leitura dos parâmetros de consulta de uma ação (`queryParams`) pelos Resources, e a conferência da unidade pedida.
 * Os valores chegam como texto (o worker, do endereço) ou como vieram dos métodos fluentes (o Nest); repetido, vale
 * o primeiro; vazio conta como ausente. Fora do formato = 400; unidade inexistente = 400 e de outro usuário = 403,
 * com a `reason` comum (`request.unit_missing`, `request.not_your_unit`).
 */
import { PAGE_SIZES, RestErrors, type Page, type QueryValue, type SortTerm, type User } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { badRequest } from '../http';
import { readSortParam, sortBy, type Sortable } from '../query';
import { fail } from './resource';

/** Os parâmetros da consulta como o Resource os recebe. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Quem age: os dados no contexto do pedido e o usuário autenticado. */
export interface Caller {
  data: PetshopData;
  user: User;
}

/** O texto do parâmetro (o primeiro, se repetido); ausente ou vazio = `undefined`. */
export function queryText(query: QueryParams, name: string): string | undefined {
  const value = query[name];
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || first === null || first === '') return undefined;
  return String(first);
}

/** Id numérico opcional; inválido = 400. */
export function queryId(query: QueryParams, name: string): number | undefined {
  const raw = queryText(query, name);
  if (raw === undefined) return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw badRequest('request.param', { name });
  return Number(raw);
}

/** Data ISO opcional; inválida = 400. */
export function queryDate(query: QueryParams, name: string): string | undefined {
  const raw = queryText(query, name);
  if (raw === undefined) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw badRequest('request.paramDate', { name });
  return raw;
}

/** Escolha fechada opcional; fora da lista = 400. */
export function queryChoice<T extends string>(query: QueryParams, name: string, allowed: readonly T[]): T | undefined {
  const raw = queryText(query, name);
  if (raw === undefined) return undefined;
  if (!allowed.includes(raw as T)) throw badRequest('request.paramChoice', { name, allowed: allowed.join(', ') });
  return raw as T;
}

/** O tamanho e a página pedidos (`size` ∈ `PAGE_SIZES`, `page` a partir de 0); fora do formato = 400. */
export function queryPaging(query: QueryParams): { size: number; requested: number } {
  const rawSize = queryText(query, 'size');
  const size = rawSize ? Number(rawSize) : PAGE_SIZES[0];
  if (!(PAGE_SIZES as readonly number[]).includes(size)) throw badRequest('request.pageSize', { sizes: PAGE_SIZES.join(', ') });
  const rawPage = queryText(query, 'page');
  if (rawPage && !/^\d{1,6}$/.test(rawPage)) throw badRequest('request.page');
  return { size, requested: rawPage ? Number(rawPage) : 0 };
}

/** A página efetiva: a pedida, ou a última se passar dela. */
export function pageWithin(requested: number, total: number, size: number): number {
  return Math.min(requested, Math.max(0, Math.ceil(total / size) - 1));
}

/** Ordena e pagina pela consulta (`page` a partir de 0, `size` ∈ `PAGE_SIZES`, `sort`); página acima da última vira a última. */
export function queryPage<T, R = T>(
  query: QueryParams,
  items: readonly T[],
  sortable: Sortable<T>,
  defaults: readonly SortTerm[],
  map?: (record: T) => R,
): Page<R> {
  const terms = readSortParam(queryText(query, 'sort') ?? null, Object.keys(sortable));
  const { size, requested } = queryPaging(query);
  const sorted = sortBy(items, terms.length ? terms : defaults, sortable);
  const page = pageWithin(requested, sorted.length, size);
  const slice = sorted.slice(page * size, page * size + size);
  return { items: map ? slice.map(map) : (slice as unknown as R[]), total: sorted.length, page, size };
}

/** A unidade existe e é do usuário? Senão, 400 (`request.unit_missing`) ou 403 (`request.not_your_unit`). */
export async function assertUnit(caller: Caller, unitId: number): Promise<void> {
  if (!(await caller.data.units.fetchById(unitId))) throw fail(RestErrors.UnitMissing, 'request.unitMissing');
  if (!caller.user.unitIds.includes(unitId)) throw fail(RestErrors.NotYourUnit, 'request.notYourUnit');
}

/** A unidade pedida (padrão: a primeira do usuário), conferida (`assertUnit`). */
export async function queryUnit(caller: Caller, query: QueryParams, name = 'unidade'): Promise<number> {
  const unitId = queryId(query, name) ?? caller.user.unitIds[0]!;
  await assertUnit(caller, unitId);
  return unitId;
}
