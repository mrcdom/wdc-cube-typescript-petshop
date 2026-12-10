/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras comuns do assunto `reports` (painel e relatórios): o escopo do pedido (unidades e período, da consulta),
 * as vendas pagas e os atendimentos do escopo, e a árvore de categorias. A unidade pedida é conferida com os erros do
 * assunto (400 inexistente, 403 de outro usuário).
 */
import { ReportErrors, type QueryValue, type ReportTree } from 'petshop-api';
import type { Sale, User, Visit } from 'petshop-contract';
import { CategoryCriteria, SaleCriteria, VisitCriteria } from '../../data/criteria';
import type { PetshopData } from '../../data/petshop-data';
import { badRequest } from '../../http';
import type { Translator } from '../../i18n/i18n';
import { fail } from '../../rest/resource';
import { addDays } from '../../util/dates';
import { periodStart, SALE_PERIODS } from '../sales/sale_mapping';

/** O que as leituras do assunto usam: os dados, o usuário, o idioma e a consulta do pedido (texto). */
export interface ReportContext {
  data: PetshopData;
  user: User;
  i18n: Translator;
  query: Record<string, QueryValue>;
}

function firstOf(value: QueryValue): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === undefined || raw === null || raw === '' ? undefined : String(raw);
}

/** Id numérico opcional da consulta; inválido = 400 `request.param`. */
export function queryIdOf(value: QueryValue, name: string): number | undefined {
  const raw = firstOf(value);
  if (raw === undefined) return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw badRequest('request.param', { name });
  return Number(raw);
}

/** Escolha fechada opcional da consulta; fora da lista = 400 `request.paramChoice`. */
export function queryChoiceOf<T extends string>(value: QueryValue, name: string, allowed: readonly T[]): T | undefined {
  const raw = firstOf(value);
  if (raw === undefined) return undefined;
  if (!allowed.includes(raw as T)) throw badRequest('request.paramChoice', { name, allowed: allowed.join(', ') });
  return raw as T;
}

/** A unidade existe e é do usuário? Senão, 400 ou 403 (as mensagens de sempre, com a `reason` do assunto). */
export async function assertReportUnit(ctx: ReportContext, unitId: number): Promise<void> {
  if (!(await ctx.data.units.fetchById(unitId))) throw fail(ReportErrors.UnitMissing, 'request.unitMissing');
  if (!ctx.user.unitIds.includes(unitId)) throw fail(ReportErrors.NotYourUnit, 'request.notYourUnit');
}

export interface Scope {
  units: number[];
  from: string;
  to: string;
  today: string;
}

export async function scopeOf(ctx: ReportContext, defaultPeriod: (typeof SALE_PERIODS)[number] = '30d'): Promise<Scope> {
  const unitId = queryIdOf(ctx.query['unidade'], 'unidade');
  if (unitId !== undefined) await assertReportUnit(ctx, unitId);
  const today = ctx.data.context.now().slice(0, 10);
  const period = queryChoiceOf(ctx.query['periodo'], 'periodo', SALE_PERIODS) ?? defaultPeriod;
  return { units: unitId === undefined ? ctx.user.unitIds : [unitId], from: periodStart(period, today), to: today, today };
}

/** Vendas pagas do período, unidade a unidade (a ordem é a da unidade no escopo, depois a da tabela). */
export async function paidSales(ctx: ReportContext, scope: Scope): Promise<Sale[]> {
  const next = addDays(scope.to, 1);
  const perUnit = await Promise.all(scope.units.map((u) => ctx.data.sales.list(new SaleCriteria().unitId().eq(u).status().eq('paga').at().ge(scope.from).at().lt(next))));
  return perUnit.flat();
}

/** Atendimentos com início entre `from` e o fim de `to`, unidade a unidade. */
export async function visitsBetween(ctx: ReportContext, units: number[], from: string, to?: string): Promise<Visit[]> {
  const perUnit = await Promise.all(
    units.map((u) => {
      const criteria = new VisitCriteria().unitId().eq(u).start().ge(from);
      return ctx.data.visits.list(to === undefined ? criteria : criteria.start().lt(to));
    }),
  );
  return perUnit.flat();
}

export function visitsIn(ctx: ReportContext, scope: Scope): Promise<Visit[]> {
  return visitsBetween(ctx, scope.units, scope.from, addDays(scope.to, 1));
}

/** Árvore com os filhos ordenados por valor e os nós sem valor retirados. */
export function prune(node: ReportTree): ReportTree {
  if (!node.children) return node;
  const children = node.children.map(prune).filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  return { ...node, children, value: node.value || children.reduce((s, c) => s + c.value, 0) };
}

/** Árvore de categorias com o valor de cada folha. */
export async function categoryTree(ctx: ReportContext, leafValue: (categoryId: number) => number, leafChildren?: (categoryId: number) => ReportTree[]): Promise<ReportTree> {
  const categories = await ctx.data.categories.list(new CategoryCriteria());
  const build = (parentId: number | null): ReportTree[] =>
    categories
      .filter((c) => c.parentId === parentId)
      .map((c) => {
        const children = build(c.id);
        if (children.length) return { id: `c${c.id}`, name: c.name, value: 0, children };
        const extra = leafChildren?.(c.id);
        return { id: `c${c.id}`, name: c.name, value: extra ? 0 : leafValue(c.id), ...(extra && { children: extra }) };
      });
  return prune({ id: 'raiz', name: ctx.i18n.t('reports.catalog'), value: 0, children: build(null) });
}

