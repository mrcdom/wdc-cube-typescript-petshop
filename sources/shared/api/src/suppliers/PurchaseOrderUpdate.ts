/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /suppliers/:id/purchase-orders/:orderId` — altera os itens (só no rascunho) e/ou a situação (só para a frente;
 * "recebido" dá entrada no estoque da unidade). Só gerentes. Devolve o pedido gravado.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors } from '../stock/stock_types';
import { SupplierErrors, type OrderItemDraft, type OrderStatus, type PurchaseOrder } from './supplier_types';

/** Altera um pedido de compra. */
export class PurchaseOrderUpdate extends RestAction<PurchaseOrderUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/suppliers/:id/purchase-orders/:orderId' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O fornecedor. */
  supplier(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** O pedido. */
  order(id: number): this {
    this.pathParams['orderId'] = id;
    return this;
  }

  /** As alterações (substitui o corpo). */
  fields(fields: PurchaseOrderUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  /** A nova situação. */
  status(status: OrderStatus): this {
    return this.bodyField('status', status);
  }

  /** Os itens (só no rascunho). */
  items(items: readonly OrderItemDraft[]): this {
    return this.bodyField('items', [...items]);
  }

  protected override decode(reply: RestReply): PurchaseOrderUpdate.Outcome {
    return this.decoded(reply, { order: reply.body as PurchaseOrder });
  }

  override encode(outcome: PurchaseOrderUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.order };
  }
}

export namespace PurchaseOrderUpdate {
  /** O corpo do pedido. */
  export type Fields = { status?: OrderStatus; items?: OrderItemDraft[] };

  export interface Outcome extends RestOutcome {
    order: PurchaseOrder;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    OrderNotFound: SupplierErrors.OrderNotFound,
    Invalid: SupplierErrors.Invalid,
    OrderBack: SupplierErrors.OrderBack,
    OrderItems: SupplierErrors.OrderItems,
    ProductMissing: SupplierErrors.ProductMissing,
    ProductNotOfSupplier: SupplierErrors.ProductNotOfSupplier,
    /** Receber: o produto não tem estoque na unidade do pedido. */
    StockNotFound: StockErrors.NotFound,
  } as const;
}
