/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/reports` (Relatórios): o place e os nomes que ele lê e escreve. A aba ativa e o período
 * são do dono; cada aba (filho dedicado, padrão 9.2) tem os seus parâmetros, declarados aqui, com o prefixo do
 * dono, e escritos só pela aba enquanto ela está ativa.
 */
import { readPeriod, type Period } from '../../../../components/period-picker/period';
import { readChoice, readId } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { DEFAULT_REPORT_PERIOD, DEFAULT_TAB, MAP_METRICS, REPORT_TABS, SALES_METRICS, type MapMetric, type ReportTab, type SalesMetric } from './tabs';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 're';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Aba (relatório). */
  tab: `${PREFIX}a`,
  /** Período. */
  period: `${PREFIX}b`,
  /** Aba Vendas: métrica do ranking de vendedores. */
  metric: `${PREFIX}c`,
  /** Aba Unidades: métrica do mapa. */
  mapMetric: `${PREFIX}d`,
  /** Aba Comprados juntos: o produto do centro. */
  product: `${PREFIX}e`,
} as const;

/** Keys of `/store/reports`. */
export class ReportsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('reports', async (app: RootPresenter) => {
    const { ReportsPresenter } = await import('./reports.presenter');
    return new ReportsPresenter(app);
  });

  /** Aba: escolha fechada; a padrão fica fora do endereço. */
  get tab(): ReportTab {
    return readChoice(this._intent.getParameterAsString(P.tab), REPORT_TABS) ?? DEFAULT_TAB;
  }

  set tab(value: ReportTab) {
    this._intent.setParameter(P.tab, value === DEFAULT_TAB ? undefined : value);
  }

  /** Period: closed choice; the default stays out of the address. */
  get period(): Period {
    return readPeriod(this._intent.getParameterAsString(P.period)) ?? DEFAULT_REPORT_PERIOD;
  }

  set period(value: Period) {
    this._intent.setParameter(P.period, value === DEFAULT_REPORT_PERIOD ? undefined : value);
  }

  /** Métrica do ranking de vendedores; a padrão (receita) fica fora do endereço. */
  get metric(): SalesMetric {
    return readChoice(this._intent.getParameterAsString(P.metric), SALES_METRICS) ?? 'revenue';
  }

  set metric(value: SalesMetric | undefined) {
    this._intent.setParameter(P.metric, value === 'revenue' ? undefined : value);
  }

  /** Métrica do mapa; a padrão (faturamento) fica fora do endereço. */
  get mapMetric(): MapMetric {
    return readChoice(this._intent.getParameterAsString(P.mapMetric), MAP_METRICS) ?? 'revenue';
  }

  set mapMetric(value: MapMetric | undefined) {
    this._intent.setParameter(P.mapMetric, value === 'revenue' ? undefined : value);
  }

  /** Produto do centro (Comprados juntos): id positivo, ou `undefined` (o mais vendido). */
  get product(): number | undefined {
    return readId(this._intent.getParameterAsString(P.product));
  }

  set product(value: number | undefined) {
    this._intent.setParameter(P.product, value);
  }
}
