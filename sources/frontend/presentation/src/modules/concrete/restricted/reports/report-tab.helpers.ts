/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Auxiliares das abas de Relatórios: a carga do relatório e a formatação (percentual, contagem, dia e árvore).
 */
import { ReportGet, type ReportName, type ReportTree } from 'petshop-shared-api';
import type { Period } from '../../../../components/period-picker/period';
import { I18n, t } from '../../../../i18n/i18n';
import { apiSession } from '../../../../infra/index';
import { type ChartNode } from './report-tab.scope';

/**
 * O relatório `name` da unidade no período (`unit` nulo: todas as unidades do usuário, a rede); `product`: o centro
 * de `comprados-juntos`. A forma `T` vem do nome.
 */
export async function loadReport<T>(name: ReportName, unit: number | null, period: Period, product?: number): Promise<T> {
  const action = new ReportGet().name(name).unit(unit).period(period);
  if (product !== undefined) action.product(product);
  return (await action.run(apiSession())).report as T;
}
export const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%');
/** Contagem com o substantivo no plural do idioma. */
export const count = (n: number, what: 'sales' | 'pets' | 'referrals' | 'owners' | 'people') => t(`reports.count.${what}`, { count: n });
/** Dia e mês curtos do idioma (`04/12`, `12/04`). */
export const dayMonth = (iso: string) => I18n.INSTANCE.date(iso, { day: '2-digit', month: '2-digit' });

/** Converte a árvore da API, com a dica de cada nó (`format` escreve o valor). */
export function chartTree(node: ReportTree, format: (value: number) => string, total = node.value): ChartNode {
  return {
    id: node.id,
    name: node.name,
    value: node.value,
    valueLabel: format(node.value),
    shareLabel: percent(node.value, total),
    hint: `${node.name}: ${format(node.value)} (${percent(node.value, total)})`,
    children: (node.children ?? []).map((child) => chartTree(child, format, total)),
  };
}
