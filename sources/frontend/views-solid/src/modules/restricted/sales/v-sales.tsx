/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Vendas: filtros (período, vendedor, forma de pagamento), grade paginada no servidor, exportação CSV e o detalhe
 * da venda em diálogo, com o recibo.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { SaleDetailScope, SalesScope } from 'petshop-frontend-presentation/sales';
import { SalesView } from './v-sales/v-sales';
import { SaleDetailView } from './v-sales/v-sale-detail';
import './sales.css';

export { SalesView } from './v-sales/v-sales';
export { SaleDetailView } from './v-sales/v-sale-detail';

/** Registra as views de vendas. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SalesScope, SalesView);
  rv(SaleDetailScope, SaleDetailView);
}
