/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `reports` (recursos `/relatorios` e `/painel`): agregados prontos para gráfico, em três formas — tabela
 * (`columns`/`rows`), árvore (`tree`) e grafo (`nodes`/`links`) —, os indicadores do painel e os erros do assunto.
 */
import { restError } from '../rest_types';

/** Códigos de período (`periodo=`). */
export const REPORT_PERIODS = ['hoje', '7d', '30d', 'mes', '90d', '6m'] as const;
/** Período. */
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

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

/** Um relatório, em qualquer das três formas (a forma vem do nome). */
export type ReportData = TableReport | TreeReport | ReferralsReport | BasketReport;

/**
 * Resposta de `/painel`. Dinheiro em centavos; razões de 0 a 1. O próximo atendimento é a linha da agenda
 * (`VisitRow`, ainda em `petshop-contract`, que especializa este tipo).
 */
export interface DashboardData<Visit = object> {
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
  next: Visit[];
  alerts: { lowStock: number; expiring: number };
}

/** Erros do assunto (parâmetro de consulta fora do formato: o genérico `RestErrors.BadRequest`). */
export const ReportErrors = {
  /** O relatório não existe. */
  ReportNotFound: restError(404, 'nao_encontrado', 'reports.not_found', 'relatório inexistente'),
  /** O produto do centro (`comprados-juntos`) não existe, ou não houve venda de produto no período. */
  ProductNotFound: restError(404, 'nao_encontrado', 'reports.product_not_found', 'produto inexistente'),
  /** O pet (`peso`) não existe. */
  PetNotFound: restError(404, 'nao_encontrado', 'reports.pet_not_found', 'pet inexistente'),
  /** A unidade pedida não existe. */
  UnitMissing: restError(400, 'pedido', 'reports.unit_missing', 'unidade inexistente'),
  /** A unidade pedida não é do usuário. */
  NotYourUnit: restError(403, 'acesso', 'reports.not_your_unit', 'unidade de outro usuário'),
} as const;
