/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `stock` no servidor: os Resources de estoque, movimentos e inventário (a tabela que o roteador do worker usa).
 */
import type { ResourceClass } from '../../rest/resource';
import { InventoryCreateResource } from './InventoryCreateResource';
import { StockLevelUpdateResource } from './StockLevelUpdateResource';
import { StockMovementCreateResource } from './StockMovementCreateResource';
import { StockMovementQueryResource } from './StockMovementQueryResource';
import { StockQueryResource } from './StockQueryResource';

export {
  InventoryCreateResource,
  StockLevelUpdateResource,
  StockMovementCreateResource,
  StockMovementQueryResource,
  StockQueryResource,
};

/** Os Resources do assunto, na ordem de busca do roteador. */
export const STOCK_RESOURCES: readonly ResourceClass[] = [
  StockQueryResource,
  StockMovementQueryResource,
  StockMovementCreateResource,
  InventoryCreateResource,
  StockLevelUpdateResource,
];
