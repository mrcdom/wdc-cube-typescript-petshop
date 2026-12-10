/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As abas de Relatórios (o vocabulário do endereço) e as escolhas fechadas de cada uma.
 */
import type { Period } from '../../../../components/period-picker/period';

/** Ids das abas, na ordem da barra. */
export const REPORT_TABS = ['vendas', 'unidades', 'servicos', 'pets', 'catalogo', 'estoque', 'indicacoes', 'cesta'] as const;

/** Aba de relatório. */
export type ReportTab = (typeof REPORT_TABS)[number];

/** Nome de cada aba. */
export const REPORT_TAB_LABELS: Record<ReportTab, string> = {
  vendas: 'Vendas',
  unidades: 'Unidades',
  servicos: 'Serviços',
  pets: 'Pets atendidos',
  catalogo: 'Catálogo',
  estoque: 'Estoque',
  indicacoes: 'Indicações',
  cesta: 'Comprados juntos',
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
