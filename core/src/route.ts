/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Rotas e o contexto que cada uma recebe. Cada recurso (resources/*.ts) exporta a sua lista de
 * rotas; o roteador as junta. As rotas leem e gravam pelos repositórios de `ctx.data`; as que não são GET rodam
 * dentro de uma transação (`required`) aberta pelo roteador. Uma rota devolve uma `Response`, um valor (vira JSON 200) ou nada (204),
 * e falha lançando `HttpError`.
 */
import type { Profile, User } from 'petshop-contract';
import { badRequest, HttpError } from './http';
import { msg, type Translator } from './i18n/i18n';
import type { PetshopData } from './data/petshop-data';
import type { Store } from './legacy/store';
import type { Server } from './server';

/** O contexto de um pedido. */
export interface Ctx {
  request: Request;
  url: URL;
  /** Parâmetros do caminho (`:id`). */
  params: Record<string, string>;
  query: URLSearchParams;
  /** Os dados no contexto do pedido (idioma, relógio, usuário): repositórios, transações e arquivos. */
  data: PetshopData;
  /** TEMPORÁRIO: área ainda não migrada. O acesso antigo à base (= `data.legacy`). */
  db: Store;
  server: Server;
  /** Usuário do token (sempre presente nas rotas autenticadas). */
  user: User;
  /** Idioma do pedido (`Accept-Language`): mensagens e documentos gerados para a pessoa. */
  i18n: Translator;
}

/** Uma rota. */
export interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Caminho com parâmetros: `/tutores/:id/pets`. */
  path: string;
  /** Exige sessão (padrão: sim). */
  auth?: boolean;
  /** Perfis com acesso (padrão: todos). */
  profiles?: readonly Profile[];
  /** Sofre latência e falhas simuladas (padrão: sim). */
  simulate?: boolean;
  run(ctx: Ctx): unknown;
}

/** Rota compilada. */
export interface CompiledRoute extends Route {
  regex: RegExp;
  names: string[];
}

/** Compila o caminho da rota numa expressão. */
export function compile(route: Route): CompiledRoute {
  const names: string[] = [];
  const pattern = route.path.replace(/[.+*?^$()[\]{}|\\]/g, '\\$&').replace(/:([a-zA-Z]+)/g, (_, name: string) => {
    names.push(name);
    return '([^/]+)';
  });
  return { ...route, regex: new RegExp(`^${pattern}$`), names };
}

/** Corpo JSON do pedido como objeto; senão, 400. */
export async function bodyOf(ctx: Ctx): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await ctx.request.json();
  } catch {
    throw badRequest('request.badJson');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw badRequest('request.notObject');
  return value as Record<string, unknown>;
}

/** Corpo JSON como lista; senão, 400. */
export async function listBodyOf(ctx: Ctx): Promise<unknown[]> {
  let value: unknown;
  try {
    value = await ctx.request.json();
  } catch {
    throw badRequest('request.badJson');
  }
  if (!Array.isArray(value)) throw badRequest('request.notList');
  return value;
}

/** Id numérico do caminho; senão, 404. */
export function idParam(ctx: Ctx, name = 'id'): number {
  const raw = ctx.params[name] ?? '';
  if (!/^\d{1,9}$/.test(raw)) throw new HttpError(404, 'nao_encontrado', msg('server.notFound'));
  return Number(raw);
}

/** Id numérico opcional da consulta; inválido = 400. */
export function queryId(ctx: Ctx, name: string): number | undefined {
  const raw = ctx.query.get(name);
  if (raw === null || raw === '') return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw badRequest('request.param', { name });
  return Number(raw);
}

/** Data ISO opcional da consulta; inválida = 400. */
export function queryDate(ctx: Ctx, name: string): string | undefined {
  const raw = ctx.query.get(name);
  if (raw === null || raw === '') return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw badRequest('request.paramDate', { name });
  return raw;
}

/** Escolha fechada opcional da consulta; fora da lista = 400. */
export function queryChoice<T extends string>(ctx: Ctx, name: string, allowed: readonly T[]): T | undefined {
  const raw = ctx.query.get(name);
  if (raw === null || raw === '') return undefined;
  if (!allowed.includes(raw as T)) throw badRequest('request.paramChoice', { name, allowed: allowed.join(', ') });
  return raw as T;
}

/** A unidade pedida (ou a primeira do usuário), conferida contra as unidades do usuário. */
export async function unitOf(ctx: Ctx, name = 'unidade'): Promise<number> {
  const unitId = queryId(ctx, name) ?? ctx.user.unitIds[0]!;
  await assertUnit(ctx, unitId);
  return unitId;
}

/** O usuário trabalha na unidade? Senão, 403. */
export async function assertUnit(ctx: Ctx, unitId: number): Promise<void> {
  if (!(await ctx.data.units.fetchById(unitId))) throw badRequest('request.unitMissing');
  if (!ctx.user.unitIds.includes(unitId)) throw new HttpError(403, 'acesso', msg('request.notYourUnit'));
}

/** TEMPORÁRIO: área ainda não migrada. `unitOf` síncrono, sobre `ctx.db`. */
export function legacyUnitOf(ctx: Ctx, name = 'unidade'): number {
  const unitId = queryId(ctx, name) ?? ctx.user.unitIds[0]!;
  legacyAssertUnit(ctx, unitId);
  return unitId;
}

/** TEMPORÁRIO: área ainda não migrada. `assertUnit` síncrono, sobre `ctx.db`. */
export function legacyAssertUnit(ctx: Ctx, unitId: number): void {
  if (!ctx.db.c('unidades').get(unitId)) throw badRequest('request.unitMissing');
  if (!ctx.user.unitIds.includes(unitId)) throw new HttpError(403, 'acesso', msg('request.notYourUnit'));
}
