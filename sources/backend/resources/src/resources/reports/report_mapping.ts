/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras comuns do assunto `reports` (painel e relatórios): o escopo do pedido (unidades e período, da consulta),
 * as vendas pagas e os atendimentos do escopo, e a árvore de categorias. A unidade pedida é conferida com os erros do
 * assunto (400 inexistente, 403 de outro usuário).
 */
import { ReportErrors, type QueryValue, type ReportTree } from 'petshop-shared-api';
import type { Sale, User, Visit } from 'petshop-shared-api';
import { CategoryCriteria, SaleCriteria, VisitCriteria } from 'petshop-backend-domain';
import type { PetshopData } from 'petshop-backend-domain';
import { badRequest } from '../../http';
import type { Translator } from '../../i18n/i18n';
import { fail } from '../../rest/resource';
import { addDays } from 'petshop-backend-domain/util/dates';
import { periodStart, SALE_PERIODS } from '../sales/sale_mapping';
import { assertUnit, queryChoice, queryId } from '../../rest/params';

/** O que as leituras do assunto usam: os dados, o usuário, o idioma e a consulta do pedido (texto). */
export interface ReportContext {
  data: PetshopData;
  user: User;
  i18n: Translator;
  query: Record<string, QueryValue>;
}

export interface Scope {
  units: number[];
  from: string;
  to: string;
  today: string;
}

export async function scopeOf(ctx: ReportContext, defaultPeriod: (typeof SALE_PERIODS)[number] = '30d'): Promise<Scope> {
  const unitId = queryId(ctx.query, 'unidade');
  if (unitId !== undefined) await assertUnit(ctx, unitId);
  const today = ctx.data.context.now().slice(0, 10);
  const period = queryChoice(ctx.query, 'periodo', SALE_PERIODS) ?? defaultPeriod;
  return { units: unitId === undefined ? ctx.user.unitIds : [unitId], from: periodStart(period, today), to: today, today };
}

/** Vendas pagas do período, unidade a unidade (a ordem é a da unidade no escopo, depois a da tabela). */
export async function paidSales(ctx: ReportContext, scope: Scope): Promise<Sale[]> {
  const next = addDays(scope.to, 1);
  const perUnit = await Promise.all(
    scope.units.map((u) => ctx.data.sales.list(new SaleCriteria().unitId().eq(u).status().eq('paid').at().ge(scope.from).at().lt(next))),
  );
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
  const children = node.children
    .map(prune)
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  return { ...node, children, value: node.value || children.reduce((s, c) => s + c.value, 0) };
}

/** Árvore de categorias com o valor de cada folha. */
export async function categoryTree(
  ctx: ReportContext,
  leafValue: (categoryId: number) => number,
  leafChildren?: (categoryId: number) => ReportTree[],
): Promise<ReportTree> {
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
