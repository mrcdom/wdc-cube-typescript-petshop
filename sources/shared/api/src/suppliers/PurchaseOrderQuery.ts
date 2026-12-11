/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` — os pedidos de compra do fornecedor, do mais novo ao mais antigo, com os nomes
 * dos produtos e o total.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SupplierErrors, type OrderRow } from './supplier_types';

/** Os pedidos de um fornecedor. */
export class PurchaseOrderQuery extends RestAction<PurchaseOrderQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers/:id/purchase-orders' };

  /** O fornecedor. */
  supplier(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): PurchaseOrderQuery.Outcome {
    return this.decoded(reply, { orders: reply.body as OrderRow[] });
  }

  override encode(outcome: PurchaseOrderQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.orders };
  }
}

export namespace PurchaseOrderQuery {
  export interface Outcome extends RestOutcome {
    orders: OrderRow[];
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
  } as const;
}
