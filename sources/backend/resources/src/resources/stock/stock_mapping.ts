/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que é comum do assunto `stock` (e do recebimento de pedido de compra): o movimento de estoque de um produto
 * numa unidade, com o registro do movimento.
 */
import { StockErrors, type MovementKind, type StockLevel } from 'petshop-shared-api';
import type { Caller } from '../../rest/params';
import { fail } from '../../rest/resource';

/** Lança o movimento (entrada, saída ou ajuste) e devolve o estoque como ficou; sem estoque, 404; negativo, 409. */
export async function moveStock(caller: Caller, productId: number, unitId: number, kind: MovementKind, quantity: number): Promise<StockLevel> {
  const { data } = caller;
  const level = await data.stock.fetchById({ productId, unitId });
  if (!level) throw fail(StockErrors.NotFound, 'notFound.stock');
  const delta = kind === 'saida' ? -quantity : quantity;
  if (level.quantity + delta < 0) throw fail(StockErrors.Short, 'catalog.stockShort', { quantity: level.quantity });
  await data.stockMovements.create({ productId, unitId, kind, quantity: delta, at: data.context.now(), userId: caller.user.id });
  return data.stock.save({ ...level, quantity: level.quantity + delta });
}
