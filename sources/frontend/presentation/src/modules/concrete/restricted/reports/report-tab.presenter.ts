/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As abas de Relatórios: filhos dedicados (padrão 9.2), uma por relatório. O dono (ReportsPresenter) cria a
 * ativa, solta a que sai, e delega a cada uma a sua parte de `applyParameters`/`publishParameters`. Cada aba
 * carrega o que é seu (com token e `deliver`), e não recarrega se a unidade, o período e os seus parâmetros
 * não mudaram (regra 17).
 */
import { ReportGet, type BasketReport, type ReferralsReport, type ReportName, type ReportTree, type TableReport, type TreeReport } from 'petshop-shared-api';
import { ChildPresenter, Scope, untracked } from 'wdc-cube';
import type { Period } from '../../../../components/period-picker/period';
import { formatMoney } from '../../../../domain/index';
import { I18n, t } from '../../../../i18n/i18n';
import { apiSession } from '../../../../infra/index';
import {
  BasketReportScope,
  ReferralsReportScope,
  SalesReportScope,
  ServicesReportScope,
  TreeReportScope,
  UnitsReportScope,
  type ChartNode,
  type ReportTabScope,
} from './report-tab.scope';
import type { ReportsKeys } from './reports.key';
import type { ReportsPresenter } from './reports.presenter';
import { MAP_METRICS, SALES_METRICS, type ReportTab } from './tabs';

/** Unidade, período e o dia de hoje (de onde os períodos contam): o contexto que o dono passa a toda aba. */
export interface TabContext {
  unit: number;
  period: Period;
  day: string;
}

/** O contrato da aba com o dono (padrão 9.1). */
export abstract class ReportTabPresenter<S extends ReportTabScope = ReportTabScope> extends ChildPresenter<ReportsPresenter, S> {
  /** Token das cargas (regra 6). */
  private pending = 0;
  /** Assinatura do que está carregado (no diário: um flip que falha a devolve). */
  private readonly loaded: (value?: string) => string;
  /** Contexto atual (no diário). */
  protected readonly context: (value?: TabContext) => TabContext;

  protected constructor(owner: ReportsPresenter, create: () => S) {
    // objeto novo: fora do diário do flip (NEW_SCOPE_NOTE em modules/links.ts)
    super(owner, untracked(create));
    untracked(() => {
      this.scope.onRetry = this.action(async () => this.reload());
      this.bind(this.scope);
    });
    this.loaded = Scope.property(this.scope, '');
    this.context = Scope.property<TabContext>(this.scope, { unit: 0, period: '30d', day: '' });
  }

  /** Estabelece (ou restabelece) o estado da aba a partir do endereço; a carga vai depois do commit. */
  applyParameters(keys: ReportsKeys, context: TabContext): void {
    this.context(context);
    this.readParameters(keys);
    if (this.signature() === this.loaded()) return;
    this.markLoading();
    this.afterCommit(() => this.load());
  }

  /** Escreve a identidade mínima da aba. */
  publishParameters(_keys: ReportsKeys): void {}

  /** Nada a soltar além do token: uma resposta de uma aba solta é descartada pelo `deliver`. */
  override release(): void {
    this.pending++;
    super.release();
  }

  /** Liga as ações próprias (uma vez, na criação). */
  protected bind(_scope: S): void {}

  /** Lê os parâmetros da aba. */
  protected readParameters(_keys: ReportsKeys): void {}

  /** O que identifica os dados em mãos (o padrão: unidade, período e dia). */
  protected signature(): string {
    const { unit, period, day } = this.context();
    return `${unit}|${period}|${day}`;
  }

  /** Pede os dados. */
  protected abstract fetch(context: TabContext): Promise<unknown>;

  /** Desenha os dados que chegaram. */
  protected abstract fill(data: unknown): void;

  /** Dentro de uma ação: marca e pede de novo. */
  protected reload(): void {
    this.markLoading();
    void this.load();
  }

  private markLoading(): void {
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      this.fetch(this.context()),
      (data) => {
        if (token !== this.pending) return;
        this.fill(data);
        this.scope.loading = false;
        this.scope.ready = true;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = caught instanceof Error ? caught.message : String(caught);
        this.loaded('');
      },
    );
  }
}

/**
 * O relatório `name` da unidade no período (`unit` nulo: todas as unidades do usuário, a rede); `product`: o centro
 * de `comprados-juntos`. A forma `T` vem do nome.
 */
async function loadReport<T>(name: ReportName, unit: number | null, period: Period, product?: number): Promise<T> {
  const action = new ReportGet().name(name).unit(unit).period(period);
  if (product !== undefined) action.product(product);
  return (await action.run(apiSession())).report as T;
}
const percent = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '0%');
/** Contagem com o substantivo no plural do idioma. */
const count = (n: number, what: 'sales' | 'pets' | 'referrals' | 'owners' | 'people') => t(`reports.count.${what}`, { count: n });
/** Dia e mês curtos do idioma (`04/12`, `12/04`). */
const dayMonth = (iso: string) => I18n.INSTANCE.date(iso, { day: '2-digit', month: '2-digit' });

/** Converte a árvore da API, com a dica de cada nó (`format` escreve o valor). */
function chartTree(node: ReportTree, format: (value: number) => string, total = node.value): ChartNode {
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

/** Aba Vendas. */
class SalesTab extends ReportTabPresenter<SalesReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new SalesReportScope());
  }

  protected override bind(scope: SalesReportScope): void {
    scope.onMetric = this.action(async (metric: string) => {
      const known = SALES_METRICS.find((m) => m === metric);
      if (!known || known === this.scope.metric) return;
      this.scope.metric = known; // os dois valores já estão em mãos: só a escolha muda
      this.refillSellers();
      this.updateHistory();
    });
  }

  protected override readParameters(keys: ReportsKeys): void {
    if (this.scope.metric === keys.metric) return;
    this.scope.metric = keys.metric;
    this.refillSellers();
  }

  override publishParameters(keys: ReportsKeys): void {
    keys.metric = this.scope.metric;
  }

  private sellersRaw: { seller: string; value: number; count: number }[] = [];

  protected async fetch({ unit, period }: TabContext) {
    return Promise.all([
      // a comparação entre unidades é da rede toda
      loadReport<TableReport>('vendas-por-unidade', null, period),
      loadReport<TableReport<{ label: string; value: number }>>('vendas-por-forma', unit, period),
      loadReport<TableReport<{ seller: string; value: number; count: number }>>('vendas-por-vendedor', unit, period),
    ]);
  }

  protected fill(data: unknown): void {
    const [byUnit, byMethod, bySeller] = data as Awaited<ReturnType<SalesTab['fetch']>>;
    const series = byUnit.columns.filter((c) => c.key !== 'date').map((c) => ({ key: c.key, name: c.label }));
    this.scope.series = series;
    this.scope.rows = byUnit.rows.map((row) => {
      const line: Record<string, number | string> = { label: dayMonth(String(row['date'])) };
      for (const s of series) line[s.key] = Number(row[s.key]) / 100; // em reais
      return line;
    });
    const total = byMethod.rows.reduce((sum, row) => sum + row.value, 0);
    this.scope.totalLabel = formatMoney(total);
    this.scope.methods = byMethod.rows
      .filter((row) => row.value > 0)
      .map((row) => ({ label: row.label, value: row.value, valueLabel: `${formatMoney(row.value)} (${percent(row.value, total)})` }));
    this.sellersRaw = bySeller.rows;
    this.refillSellers();
  }

  private refillSellers(): void {
    const byCount = this.scope.metric === 'vendas';
    this.scope.sellers = this.sellersRaw
      .map((row) => ({
        label: row.seller,
        value: byCount ? row.count : row.value,
        valueLabel: byCount ? count(row.count, 'sales') : formatMoney(row.value),
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }
}

/** Aba Unidades (mapa). */
class UnitsTab extends ReportTabPresenter<UnitsReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new UnitsReportScope());
  }

  protected override bind(scope: UnitsReportScope): void {
    scope.onMetric = this.action(async (metric: string) => {
      const known = MAP_METRICS.find((m) => m === metric);
      if (!known || known === this.scope.metric) return;
      this.scope.metric = known;
      this.updateHistory();
    });
  }

  protected override readParameters(keys: ReportsKeys): void {
    this.scope.metric = keys.mapMetric;
  }

  override publishParameters(keys: ReportsKeys): void {
    keys.mapMetric = this.scope.metric;
  }

  protected fetch({ period }: TabContext) {
    // o mapa é da rede toda (as unidades do usuário)
    return loadReport<TableReport<{ id: string; state: string; customers: number; revenue: number }>>('estados', null, period);
  }

  protected fill(data: unknown): void {
    const report = data as TableReport<{ id: string; state: string; customers: number; revenue: number }>;
    this.scope.states = report.rows.map((row) => ({ ...row, revenueLabel: formatMoney(row.revenue) }));
  }
}

/** Aba com árvore: catálogo (vendas por produto), estoque (valor imobilizado) ou pets (atendidos por raça). */
class TreeTab extends ReportTabPresenter<TreeReportScope> {
  constructor(
    owner: ReportsPresenter,
    private readonly kind: 'catalogo' | 'estoque' | 'pets',
  ) {
    super(owner, () => {
      const scope = new TreeReportScope();
      scope.kind = kind;
      scope.caption = t(`reports.captions.${kind}`);
      return scope;
    });
  }

  protected fetch({ unit, period }: TabContext) {
    const name = this.kind === 'catalogo' ? 'catalogo' : this.kind === 'estoque' ? 'estoque-valor' : 'pets-especies';
    return loadReport<TreeReport>(name, unit, period);
  }

  protected fill(data: unknown): void {
    const { tree } = data as TreeReport;
    const format = this.kind === 'pets' ? (n: number) => count(n, 'pets') : formatMoney;
    this.scope.tree = chartTree(tree, format);
    this.scope.totalLabel = format(tree.value);
  }
}

/** Aba Serviços. */
class ServicesTab extends ReportTabPresenter<ServicesReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new ServicesReportScope());
  }

  protected async fetch({ unit, period }: TabContext) {
    return Promise.all([
      loadReport<TreeReport>('servicos-receita', unit, period),
      loadReport<TableReport>('atendimentos-semana', unit, period),
    ]);
  }

  protected fill(data: unknown): void {
    const [revenue, weekly] = data as Awaited<ReturnType<ServicesTab['fetch']>>;
    this.scope.revenue = chartTree(revenue.tree, formatMoney);
    this.scope.totalLabel = formatMoney(revenue.tree.value);
    const categories = weekly.columns.filter((c) => c.key !== 'week');
    this.scope.categories = categories.map((c) => c.label);
    this.scope.weeks = weekly.rows.map((row) => ({
      label: dayMonth(String(row['week'])),
      values: categories.map((c) => Number(row[c.key])),
    }));
  }
}

/** Aba Indicações. */
class ReferralsTab extends ReportTabPresenter<ReferralsReportScope> {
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
    this.scope.nodes = report.nodes.filter((node) => shown.has(node.id)).map((node) => ({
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

/** Aba Comprados juntos. */
class BasketTab extends ReportTabPresenter<BasketReportScope> {
  /** Produto do centro pedido (no diário). */
  private readonly product = Scope.property<number | undefined>(this.scope, undefined);

  constructor(owner: ReportsPresenter) {
    super(owner, () => new BasketReportScope());
  }

  protected override bind(scope: BasketReportScope): void {
    scope.onCenter = this.action(async (id: number) => {
      if (!Number.isInteger(id) || id <= 0 || id === this.product()) return;
      this.product(id);
      this.updateHistory();
      this.reload();
    });
  }

  protected override readParameters(keys: ReportsKeys): void {
    this.product(keys.product);
  }

  override publishParameters(keys: ReportsKeys): void {
    keys.product = this.product();
  }

  protected override signature(): string {
    return `${super.signature()}|${this.product() ?? ''}`;
  }

  protected fetch({ unit, period }: TabContext) {
    const product = this.product();
    return loadReport<BasketReport>('comprados-juntos', unit, period, product || undefined);
  }

  protected fill(data: unknown): void {
    const report = data as BasketReport;
    this.scope.nodes = report.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      shortName: node.name.split(' ').slice(0, 4).join(' '),
      center: node.center,
      weight: report.links.find((link) => link.target === node.id)?.weight ?? 0,
    }));
    this.scope.centerName = report.nodes.find((node) => node.center)?.name ?? '';
  }
}

/** Cria a aba. */
export function createTab(tab: ReportTab, owner: ReportsPresenter): ReportTabPresenter {
  switch (tab) {
    case 'vendas':
      return new SalesTab(owner);
    case 'unidades':
      return new UnitsTab(owner);
    case 'servicos':
      return new ServicesTab(owner);
    case 'catalogo':
    case 'estoque':
    case 'pets':
      return new TreeTab(owner, tab);
    case 'indicacoes':
      return new ReferralsTab(owner);
    case 'cesta':
      return new BasketTab(owner);
  }
}
