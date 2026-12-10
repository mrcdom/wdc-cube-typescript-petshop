/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /vendas` no servidor: abre o rascunho na unidade (do usuário), com quem vende e o cliente opcional.
 */
import { SaleCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { int } from '../../validate';
import { readCustomerId, saleDetail } from './sale_mapping';

export class SaleCreateResource extends SaleCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data, user } = caller;
    const body = objectBody(this.body);
    const unitId = int(body, 'unitId', { label: 'Unidade' });
    await assertUnit(caller, unitId);
    const customerId = await readCustomerId(caller, body);
    const sale = await data.sales.create({
      unitId,
      cashId: null,
      sellerId: user.id,
      customerId,
      status: 'rascunho',
      items: [],
      payments: [],
      total: 0,
      at: data.context.now(),
    });
    return this.outcome({ sale: await saleDetail(caller, sale) }, 201);
  }
}
