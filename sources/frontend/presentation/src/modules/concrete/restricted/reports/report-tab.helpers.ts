/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Helpers of the Reports tabs: loading the report and the formatting (percentage, count, day and tree).
 */
import { ReportGet, type ReportName, type ReportTree } from 'petshop-shared-api';
import type { Period } from '../../../../components/period-picker/period';
import { I18n, t } from '../../../../i18n/i18n';
import { apiSession } from '../../../../infra/index';
import { type ChartNode } from './report-tab.scope';

/**
 * The report `name` of the unit in the period (`unit` null: all the user's units, the network); `product`: the center
 * of `bought-together`. The shape `T` comes from the name.
 */
export async function loadReport<T>(name: ReportName, unit: number | null, period: Period, product?: number): Promise<T> {
  const action = new ReportGet().name(name).unit(unit).period(period);
  if (product !== undefined) action.product(product);
  return (await action.run(apiSession())).report as T;
}
export const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%');
/** Count with the noun in the language's plural. */
export const count = (n: number, what: 'sales' | 'pets' | 'referrals' | 'owners' | 'people') => t(`reports.count.${what}`, { count: n });
/** The language's short day and month (`04/12`, `12/04`). */
export const dayMonth = (iso: string) => I18n.INSTANCE.date(iso, { day: '2-digit', month: '2-digit' });

/** Converts the API tree, with each node's tooltip (`format` writes the value). */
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
