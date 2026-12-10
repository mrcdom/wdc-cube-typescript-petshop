/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso `/painel`: os indicadores do dia, a meta e os agregados do período, num pedido só.
 */
import { HttpClient } from '../../../../infra/index';
import type { Period } from '../../../../components/period-picker/period';

/** Próximo atendimento (a forma de linha da agenda, reduzida ao que o painel mostra). */
export interface DashboardVisit {
  id: number;
  start: string;
  petName: string;
  customerName: string;
  serviceNames: string[];
  professionalName: string;
  color: string;
}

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
  topProducts: { id: number; name: string; shortName?: string; quantity: number; revenue: number }[];
  campaigns: { id: number; title: string; bannerUrl: string }[];
  next: DashboardVisit[];
  alerts: { lowStock: number; expiring: number };
}

/** Acesso ao painel. */
export class DashboardApi {
  /** A instância usada pelo presenter (os testes a espionam). */
  static readonly INSTANCE = new DashboardApi();

  /** Os indicadores da unidade no período. */
  async load(unitId: number, period: Period): Promise<DashboardData> {
    return HttpClient.INSTANCE.request<DashboardData>('GET', `/painel?unidade=${unitId}&periodo=${period}`);
  }
}
