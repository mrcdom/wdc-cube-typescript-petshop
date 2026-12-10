/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aba Indicações dos Relatórios.
 */
import { type ReferralsReport } from 'petshop-shared-api';
import { t } from '../../../../i18n/i18n';
import { ReferralsReportScope } from './report-tab.scope';
import type { ReportsPresenter } from './reports.presenter';
import { loadReport, count } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** Aba Indicações. */
export class ReferralsTab extends ReportTabPresenter<ReferralsReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new ReferralsReportScope());
  }

  protected fetch({ unit, period }: TabContext) {
    return loadReport<ReferralsReport>('indicacoes', unit, period);
  }

  protected fill(data: unknown): void {
    const report = data as ReferralsReport;
    // o grafo mostra as redes de indicação (3 tutores ou mais), as maiores primeiro, até 70 nós: os pares
    // soltos se espalham pelas bordas e não dizem nada que a lista ao lado não diga
    const shown = new Set(largestGroups(report, 3, 70));
    this.scope.nodes = report.nodes
      .filter((node) => shown.has(node.id))
      .map((node) => ({
        id: node.id,
        name: node.name,
        referrals: node.referrals,
        targets: report.links.filter((link) => link.source === node.id).map((link) => link.target),
      }));
    this.scope.top = [...report.nodes]
      .sort((a, b) => b.referrals - a.referrals)
      .slice(0, 5)
      .map((node) => `${node.name}: ${count(node.referrals, 'referrals')}`);
    this.scope.summary = t('reports.referralsSummary', {
      links: count(report.links.length, 'referrals'),
      nodes: count(report.nodes.length, 'owners'),
      shown: count(shown.size, 'people'),
    });
  }
}

/** Ids dos tutores dos grupos ligados (componentes) com `min` nós ou mais, dos maiores aos menores, até `max`. */
function largestGroups(report: ReferralsReport, min: number, max: number): number[] {
  const neighbors = new Map<number, number[]>();
  for (const { source, target } of report.links) {
    neighbors.set(source, [...(neighbors.get(source) ?? []), target]);
    neighbors.set(target, [...(neighbors.get(target) ?? []), source]);
  }
  const seen = new Set<number>();
  const groups: number[][] = [];
  for (const node of report.nodes) {
    if (seen.has(node.id)) continue;
    const group: number[] = [];
    const stack = [node.id];
    seen.add(node.id);
    while (stack.length) {
      const id = stack.pop()!;
      group.push(id);
      for (const next of neighbors.get(id) ?? []) if (!seen.has(next)) (seen.add(next), stack.push(next));
    }
    if (group.length >= min) groups.push(group);
  }
  groups.sort((a, b) => b.length - a.length);
  const ids: number[] = [];
  for (const group of groups) {
    if (ids.length + group.length > max) break;
    ids.push(...group);
  }
  return ids;
}
