/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/estoque`: o estoque da unidade, agrupado por categoria ou fornecedor (com a soma do
 * valor imobilizado), os alertas e os totais.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../domain/index';
import { formatQuantity } from '../products/catalog-format';
import type { MovementKind } from './movement/stock-movement.key';
import { STOCK_GROUPINGS, type StockGrouping } from './stock.key';
import type { StockGridRow } from './stock-table';

/** Nome de cada agrupamento. */
export const GROUPING_LABELS: Record<StockGrouping, string> = {
  get categoria() {
    return t('stock.groupings.categoria');
  },
  get fornecedor() {
    return t('stock.groupings.fornecedor');
  },
};

/** Tela do estoque. */
@Observable
export class StockScope extends Scope {
  @observe() loading = false;
  @observe() error?: string;
  /** Agrupar por (do endereço); sem ele, lista plana. */
  @observe() groupBy?: StockGrouping;
  /** Só os produtos abaixo do mínimo ou zerados (do endereço). */
  @observe() alertsOnly = false;
  @observe() rows: StockGridRow[] = [];
  @observe() unitName = '';
  /** Valor total imobilizado (centavos), da unidade inteira. */
  @observe() totalValue = 0;
  /** Produtos com alerta (baixo ou zerado), da unidade inteira. */
  @observe() alertCount = 0;
  /** Produtos zerados, da unidade inteira. */
  @observe() zeroCount = 0;
  /** Produtos da unidade. */
  @observe() productCount = 0;

  /** Rótulos da escolha de agrupamento (o primeiro é "sem agrupar"). */
  readonly groupingLabels = [t('stock.noGrouping'), ...STOCK_GROUPINGS.map((g) => GROUPING_LABELS[g])];

  onGroupBy = Scope.ASYNC_ACTION_ONE<StockGrouping | undefined>();
  onAlertsOnly = Scope.ASYNC_ACTION_BOOLEAN;
  /** Lançar um movimento (produto e tipo). */
  onMove = Scope.ASYNC_ACTION_TWO<number, MovementKind>();
  /** Movimento sem produto escolhido (o diálogo pede o produto). */
  onNewMovement = Scope.ASYNC_ACTION;
  onCount = Scope.ASYNC_ACTION;
  onOpenProduct = Scope.ASYNC_ACTION_NUMBER;
  onRefresh = Scope.ASYNC_ACTION;

  get groupingIndex(): number {
    return this.groupBy ? STOCK_GROUPINGS.indexOf(this.groupBy) + 1 : 0;
  }

  /** As colunas de agrupamento da grade (o campo da linha). */
  get grouping(): string[] {
    return this.groupBy === 'categoria' ? ['categoryName'] : this.groupBy === 'fornecedor' ? ['supplierName'] : [];
  }

  get totalValueLabel(): string {
    return formatMoney(this.totalValue);
  }

  get productCountLabel(): string {
    return formatQuantity(this.productCount);
  }

  get alertLabel(): string {
    return t('stock.products', { count: this.alertCount, qty: formatQuantity(this.alertCount) });
  }

  get zeroLabel(): string {
    return t('stock.products', { count: this.zeroCount, qty: formatQuantity(this.zeroCount) });
  }

  /** "Mostrando 312 de 5.000". */
  get shownLabel(): string {
    const values = { count: this.rows.length, qty: formatQuantity(this.rows.length) };
    return this.alertsOnly ? t('stock.shownAlerts', values) : t('stock.shown', values);
  }
}
