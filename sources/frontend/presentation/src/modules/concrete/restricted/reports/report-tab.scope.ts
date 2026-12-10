/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scopes das abas de Relatórios (filhos dedicados). Os números chegam crus (para os gráficos fazerem as
 * contas) e, ao lado, o texto de leitura já formatado (dicas, totais).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import type { MapMetric, SalesMetric } from './tabs';

/** Base das abas: espera e falha da carga. */
@Observable
export abstract class ReportTabScope extends Scope {
  /** Esperando o servidor. */
  @observe() loading = true;
  /** Já chegou a primeira carga (as seguintes não apagam o gráfico: o dado novo entra no lugar). */
  @observe() ready = false;
  /** Falha da última carga. */
  @observe() error = '';

  onRetry = Scope.ASYNC_ACTION;
}

/** Nó de árvore pronto para o gráfico: valor cru e a dica de leitura. */
export interface ChartNode {
  id: string;
  name: string;
  /** Centavos ou contagem, conforme a aba. */
  value: number;
  /** O valor para leitura ("R$ 12.345,00" ou "1.234 pets"). */
  valueLabel: string;
  /** A participação no total ("18%"). */
  shareLabel: string;
  /** "Rações: R$ 12.345,00 (18%)". */
  hint: string;
  children: ChartNode[];
}

/** Uma série de linha (unidade). */
export interface ChartSeries {
  /** Campo na linha. */
  key: string;
  /** Nome na legenda. */
  name: string;
}

/** Uma fatia/barra com valor cru e texto. */
export interface ChartSlice {
  label: string;
  /** Valor cru (centavos ou contagem). */
  value: number;
  /** Texto de leitura do valor. */
  valueLabel: string;
}

/** Aba Vendas: por unidade no tempo, por forma de pagamento, por vendedor. */
@Observable
export class SalesReportScope extends ReportTabScope {
  /** Séries (uma por unidade). */
  @observe() series: ChartSeries[] = [];
  /** Linhas do gráfico: `label` (dia) e, por série, o valor em reais. */
  @observe() rows: Record<string, number | string>[] = [];
  /** Formas de pagamento. */
  @observe() methods: ChartSlice[] = [];
  /** Vendedores (o valor segue a métrica). */
  @observe() sellers: ChartSlice[] = [];
  /** Métrica do ranking de vendedores (do endereço). */
  @observe() metric: SalesMetric = 'receita';
  /** Total do período, para leitura. */
  @observe() totalLabel = '';

  onMetric = Scope.ASYNC_ACTION_STRING;
}

/** Um estado do mapa. */
export interface StateRow {
  /** Id do mapa (`BR-SP`). */
  id: string;
  state: string;
  customers: number;
  /** Centavos. */
  revenue: number;
  revenueLabel: string;
}

/** Aba Unidades: tutores e faturamento por estado, no mapa do Brasil. */
@Observable
export class UnitsReportScope extends ReportTabScope {
  @observe() states: StateRow[] = [];
  @observe() metric: MapMetric = 'faturamento';

  onMetric = Scope.ASYNC_ACTION_STRING;

  /** Nome da métrica, para a legenda. */
  get metricLabel(): string {
    return this.metric === 'tutores' ? t('reports.units.customers') : t('reports.units.revenueInPeriod');
  }
}

/** Aba com uma árvore (catálogo, estoque, pets). */
@Observable
export class TreeReportScope extends ReportTabScope {
  @observe() tree?: ChartNode;
  /** Total da raiz, para leitura. */
  @observe() totalLabel = '';
  /** Explicação do gráfico. */
  @observe() caption = '';
  /** Qual gráfico (a view escolhe o widget). */
  @observe() kind: 'catalogo' | 'estoque' | 'pets' = 'catalogo';
}

/** Uma semana dos atendimentos por categoria. */
export interface WeekRow {
  /** Rótulo (`DD/MM`, a segunda-feira). */
  label: string;
  /** Contagem por categoria, na ordem de `categories`. */
  values: number[];
}

/** Aba Serviços: receita categoria → serviço → porte e atendimentos por semana. */
@Observable
export class ServicesReportScope extends ReportTabScope {
  @observe() revenue?: ChartNode;
  @observe() categories: string[] = [];
  @observe() weeks: WeekRow[] = [];
  @observe() totalLabel = '';
}

/** Nó do grafo de indicações. */
export interface ReferralNode {
  id: number;
  name: string;
  referrals: number;
  /** Indicados por ele. */
  targets: number[];
}

/** Aba Indicações: quem indicou quem. */
@Observable
export class ReferralsReportScope extends ReportTabScope {
  @observe() nodes: ReferralNode[] = [];
  /** Os que mais indicaram, para leitura ("Ana Souza: 4"). */
  @observe() top: string[] = [];
  @observe() summary = '';
}

/** Nó do grafo de "comprados juntos". */
export interface BasketNode {
  id: number;
  name: string;
  /** Nome curto (até quatro palavras), para o rótulo no grafo. */
  shortName: string;
  center: boolean;
  /** Vendas em que saiu junto com o do centro (0 no centro). */
  weight: number;
}

/** Aba Comprados juntos: o produto do centro e os que saem com ele. */
@Observable
export class BasketReportScope extends ReportTabScope {
  @observe() nodes: BasketNode[] = [];
  /** Nome do produto do centro. */
  @observe() centerName = '';

  /** Põe outro produto (pelo id) no centro. */
  onCenter = Scope.ASYNC_ACTION_NUMBER;
}
