/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Estoque: indicadores, agrupamento e "só com alerta"; grade no cliente com filtros por coluna, grupos com
 * soma, totais e ações por linha. Diálogos de movimento (entrada, saída, ajuste) e de inventário.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { StockCountScope, StockMovementScope, StockScope } from 'petshop-frontend-presentation/stock';
import { DIALOG_SIZES } from '../../v-root';
import { StockView } from './v-stock/v-stock';
import { StockMovementView } from './v-stock/v-stock-movement';
import { StockCountView } from './v-stock/v-stock-count';
import '../customers/customers.css';
import './stock.css';

export { StockView } from './v-stock/v-stock';
export { StockMovementView } from './v-stock/v-stock-movement';
export { StockCountView } from './v-stock/v-stock-count';

/** Registra as views do estoque. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(StockScope, StockView);
  rv(StockMovementScope, StockMovementView);
  rv(StockCountScope, StockCountView);
  DIALOG_SIZES.set(StockCountScope, 'lg');
}
