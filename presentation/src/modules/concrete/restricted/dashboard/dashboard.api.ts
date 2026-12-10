/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/painel`: os indicadores do dia, a meta e os agregados do período, num pedido só.
 */
import type { DashboardData } from 'petshop-contract';
import { HttpClient } from '../../../../infra/index';
import type { Period } from '../../../../components/period-picker/period';

export type { DashboardData };

/** Próximo atendimento (a linha da agenda). */
export type DashboardVisit = DashboardData['next'][number];

/** Acesso ao painel. */
export class DashboardApi {
  /** A instância usada pelo presenter (os testes a espionam). */
  static readonly INSTANCE = new DashboardApi();

  /** Os indicadores da unidade no período. */
  async load(unitId: number, period: Period): Promise<DashboardData> {
    return HttpClient.INSTANCE.request<DashboardData>('GET', `/painel?unidade=${unitId}&periodo=${period}`);
  }
}
