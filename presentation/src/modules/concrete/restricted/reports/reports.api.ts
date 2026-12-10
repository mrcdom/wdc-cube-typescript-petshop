/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/relatorios/:nome`: agregados prontos para gráfico, em três formas — tabela (`columns`/`rows`),
 * árvore (`tree`) e grafo (`nodes`/`links`).
 */
import type { ReportName } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';
import type { Period } from '../../../../components/period-picker/period';

export type { BasketReport, GraphReport, ReferralsReport, ReportName, ReportTree, TableReport, TreeReport } from 'petshop-contract';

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
