/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As abas de Relatórios (o vocabulário do endereço) e as escolhas fechadas de cada uma.
 */
import { t } from '../../../../i18n/i18n';
import type { Period } from '../../../../components/period-picker/period';

/** Ids das abas, na ordem da barra. */
export const REPORT_TABS = ['vendas', 'unidades', 'servicos', 'pets', 'catalogo', 'estoque', 'indicacoes', 'cesta'] as const;

/** Aba de relatório. */
export type ReportTab = (typeof REPORT_TABS)[number];

/** Nome de cada aba. */
export const REPORT_TAB_LABELS: Record<ReportTab, string> = {
  get vendas() {
    return t('reports.tabs.vendas');
  },
  get unidades() {
    return t('reports.tabs.unidades');
  },
  get servicos() {
    return t('reports.tabs.servicos');
  },
  get pets() {
    return t('reports.tabs.pets');
  },
  get catalogo() {
    return t('reports.tabs.catalogo');
  },
  get estoque() {
    return t('reports.tabs.estoque');
  },
  get indicacoes() {
    return t('reports.tabs.indicacoes');
  },
  get cesta() {
    return t('reports.tabs.cesta');
  },
};

/** Aba de quem não escolheu. */
export const DEFAULT_TAB: ReportTab = 'vendas';

/** Período de quem não escolheu. */
export const DEFAULT_REPORT_PERIOD: Period = '30d';

/** Métrica do ranking de vendedores (aba Vendas). */
export const SALES_METRICS = ['receita', 'vendas'] as const;
/** Métrica do ranking de vendedores. */
export type SalesMetric = (typeof SALES_METRICS)[number];

/** Métrica do mapa (aba Unidades). */
export const MAP_METRICS = ['faturamento', 'tutores'] as const;
/** Métrica do mapa. */
export type MapMetric = (typeof MAP_METRICS)[number];
