/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /estoque/movimentos` no servidor: unidade do usuário, produto existente, tipo e quantidade (o ajuste pode
 * ser negativo, nunca zero); lança o movimento. 201 com o estoque como ficou.
 */
import { StockMovementCreate } from 'petshop-shared-api';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int, oneOf } from '../../validate';
import { findProduct } from '../catalog/catalog_mapping';
import { moveStock } from './stock_mapping';

export class StockMovementCreateResource extends StockMovementCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<StockMovementCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'Unidade' });
    await assertUnit(caller, unitId);
    const productId = (await findProduct(caller, int(body, 'productId', { label: 'Produto' }))).id;
    const kind = oneOf(body, 'kind', ['in', 'out', 'adjustment'] as const, { label: 'Tipo' });
    const quantity = int(body, 'quantity', { label: 'Quantidade', min: kind === 'adjustment' ? -100_000 : 1, max: 100_000 });
    if (quantity === 0) throw fail(StockMovementCreate.Errors.QuantityZero, 'catalog.quantityZero');
    return this.outcome({ level: await moveStock(caller, productId, unitId, kind, quantity) }, 201);
  }
}
