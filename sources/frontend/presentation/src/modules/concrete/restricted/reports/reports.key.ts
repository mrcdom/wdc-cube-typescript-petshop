/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/loja/relatorios` (Relatórios): o place e os nomes que ele lê e escreve. A aba ativa e o período
 * são do dono; cada aba (filho dedicado, padrão 9.2) tem os seus parâmetros, declarados aqui, com o prefixo do
 * dono, e escritos só pela aba enquanto ela está ativa.
 */
import { readPeriod, type Period } from '../../../../components/period-picker/period';
import { readChoice, readId } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import {
  DEFAULT_REPORT_PERIOD,
  DEFAULT_TAB,
  MAP_METRICS,
  REPORT_TABS,
  SALES_METRICS,
  type MapMetric,
  type ReportTab,
  type SalesMetric,
} from './tabs';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 're';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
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

/** Keys de `/loja/relatorios`. */
export class ReportsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('relatorios', async (app: RootPresenter) => {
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

  /** Período: escolha fechada; o padrão fica fora do endereço. */
  get period(): Period {
    return readPeriod(this._intent.getParameterAsString(P.period)) ?? DEFAULT_REPORT_PERIOD;
  }

  set period(value: Period) {
    this._intent.setParameter(P.period, value === DEFAULT_REPORT_PERIOD ? undefined : value);
  }

  /** Métrica do ranking de vendedores; a padrão (receita) fica fora do endereço. */
  get metric(): SalesMetric {
    return readChoice(this._intent.getParameterAsString(P.metric), SALES_METRICS) ?? 'receita';
  }

  set metric(value: SalesMetric | undefined) {
    this._intent.setParameter(P.metric, value === 'receita' ? undefined : value);
  }

  /** Métrica do mapa; a padrão (faturamento) fica fora do endereço. */
  get mapMetric(): MapMetric {
    return readChoice(this._intent.getParameterAsString(P.mapMetric), MAP_METRICS) ?? 'faturamento';
  }

  set mapMetric(value: MapMetric | undefined) {
    this._intent.setParameter(P.mapMetric, value === 'faturamento' ? undefined : value);
  }

  /** Produto do centro (Comprados juntos): id positivo, ou `undefined` (o mais vendido). */
  get product(): number | undefined {
    return readId(this._intent.getParameterAsString(P.product));
  }

  set product(value: number | undefined) {
    this._intent.setParameter(P.product, value);
  }
}
