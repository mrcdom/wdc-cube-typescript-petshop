/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/relatorios/:nome` e `/painel`: agregados prontos para gráfico, em três formas — tabela
 * (`columns`/`rows`), árvore (`tree`) e grafo (`nodes`/`links`) — e os indicadores do painel.
 */
import type { VisitRow } from './schedule';

/** Os relatórios que a API conhece. */
export type ReportName =
  | 'vendas-por-unidade'
  | 'vendas-por-forma'
  | 'vendas-por-vendedor'
  | 'estados'
  | 'catalogo'
  | 'indicacoes'
  | 'estoque-valor'
  | 'servicos-receita'
  | 'pets-especies'
  | 'atendimentos-semana'
  | 'comprados-juntos'
  | 'peso';

/** Relatório em tabela. */
export interface TableReport<Row = Record<string, number | string>> {
  columns: { key: string; label: string }[];
  rows: Row[];
}

/** Nó de árvore de relatório (valor: centavos ou contagem, conforme o relatório). */
export interface ReportTree {
  id: string;
  name: string;
  value: number;
  children?: ReportTree[];
}

/** Relatório em árvore. */
export interface TreeReport {
  tree: ReportTree;
}

/** Relatório em grafo. */
export interface GraphReport<Node, Link> {
  nodes: Node[];
  links: Link[];
}

/** Indicações: quem indicou quem. */
export type ReferralsReport = GraphReport<{ id: number; name: string; unitId: number; referrals: number }, { source: number; target: number }>;

/** Comprados juntos: o produto do centro e os que saem com ele. */
export type BasketReport = GraphReport<{ id: number; name: string; center: boolean }, { source: number; target: number; weight: number }>;

/** Resposta de `/painel`. Dinheiro em centavos; razões de 0 a 1. */
export interface DashboardData {
  date: string;
  units: number[];
  visits: { total: number; done: number; inProgress: number; upcoming: number; cancelled: number };
  occupancy: number;
  sales: { count: number; revenue: number; ticket: number };
  goal: { monthly: number; achieved: number; ratio: number };
  daily: { date: string; revenue: number; count: number }[];
  /** `shortName`: tipo e marca (sem variante nem tamanho), ou o nome, se o produto não tiver linha. */
  topProducts: { id: number; name: string; shortName: string; quantity: number; revenue: number }[];
  campaigns: { id: number; title: string; bannerUrl: string }[];
  /** Próximos atendimentos (até 8). */
  next: VisitRow[];
  alerts: { lowStock: number; expiring: number };
}
