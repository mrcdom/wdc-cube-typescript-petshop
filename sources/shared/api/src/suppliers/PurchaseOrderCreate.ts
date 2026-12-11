/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /suppliers/:id/purchase-orders` — cria um pedido em rascunho para uma unidade do usuário, com produtos do
 * fornecedor (sem custo, vale o do produto). Só gerentes. 201 com o pedido.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type OrderItemDraft, type PurchaseOrder } from './supplier_types';

/** Cria um pedido de compra. */
export class PurchaseOrderCreate extends RestAction<PurchaseOrderCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/suppliers/:id/purchase-orders' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O fornecedor. */
  supplier(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Todos os campos (substitui o corpo). */
  fields(fields: PurchaseOrderCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** A unidade que recebe (do usuário). */
  unitId(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** Os itens. */
  items(items: readonly OrderItemDraft[]): this {
    return this.bodyField('items', [...items]);
  }

  protected override decode(reply: RestReply): PurchaseOrderCreate.Outcome {
    return this.decoded(reply, { order: reply.body as PurchaseOrder });
  }

  override encode(outcome: PurchaseOrderCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.order };
  }
}

export namespace PurchaseOrderCreate {
  /** O corpo do pedido. */
  export type Fields = { unitId: number; items: OrderItemDraft[] };

  export interface Outcome extends RestOutcome {
    order: PurchaseOrder;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    Invalid: SupplierErrors.Invalid,
    ProductMissing: SupplierErrors.ProductMissing,
    ProductNotOfSupplier: SupplierErrors.ProductNotOfSupplier,
  } as const;
}
