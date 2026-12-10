/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `stock` (subcaminho do pacote).
 */
export { StockApi, type StockRow } from './stock.api';
export { StockKeys, STOCK_GROUPINGS, type StockGrouping } from './stock.key';
export { StockPresenter } from './stock.presenter';
export { GROUPING_LABELS, StockScope } from './stock.scope';
export { stockGridRow, type StockGridRow } from './stock-table';
export { StockMovementKeys, MOVEMENT_KINDS, type MovementKind } from './movement/stock-movement.key';
export { StockMovementPresenter } from './movement/stock-movement.presenter';
export { MOVEMENT_LABELS, StockMovementScope, type MovementRow } from './movement/stock-movement.scope';
export { StockCountKeys } from './count/stock-count.key';
export { categoryChoices, StockCountPresenter } from './count/stock-count.presenter';
export { StockCountScope, type CountCategory, type CountRow } from './count/stock-count.scope';
