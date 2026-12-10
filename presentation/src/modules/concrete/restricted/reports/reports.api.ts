/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/relatorios/:nome`: agregados prontos para gráfico, em três formas — tabela (`columns`/`rows`),
 * árvore (`tree`) e grafo (`nodes`/`links`).
 */
import { HttpClient } from '../../../../infra/index';
import type { Period } from '../../../../components/period-picker/period';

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

/** Acesso aos relatórios. */
export class ReportsApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new ReportsApi();

  /**
   * O relatório `name` da unidade no período (`unitId` nulo: todas as unidades do usuário, a rede); `extra`
   * vai na consulta (ex.: `produto`).
   */
  async load<T>(name: ReportName, unitId: number | null, period: Period, extra: Record<string, string | number> = {}): Promise<T> {
    const query = new URLSearchParams({ periodo: period });
    if (unitId !== null) query.set('unidade', String(unitId));
    for (const [key, value] of Object.entries(extra)) query.set(key, String(value));
    return HttpClient.INSTANCE.request<T>('GET', `/relatorios/${name}?${query.toString()}`);
  }
}
