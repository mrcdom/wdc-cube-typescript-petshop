/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PATCH /vendas/:id` — troca os itens e/ou o cliente do rascunho (a lista de itens vai inteira), ou cancela a venda
 * (`status: 'cancelled'`: rascunho descartado, ou venda paga estornada pelo gerente). Devolve a venda.
 *
 *   const { sale } = await new SaleUpdate().id(7).items(items).run(session);
 *   await new SaleUpdate().id(7).cancel().run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SaleDetail, type SaleItemInput } from './sale_types';

/** Troca os itens e/ou o cliente do rascunho. */
export class SaleUpdate extends RestAction<SaleUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/vendas/:id' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** A venda. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Os itens (a lista inteira). */
  items(items: readonly SaleItemInput[]): this {
    return this.bodyField('items', items);
  }

  /** O cliente (`null`: tira o cliente). */
  customer(customerId: number | null): this {
    return this.bodyField('customerId', customerId);
  }

  /** Cancela (ou estorna) a venda. */
  cancel(): this {
    return this.bodyField('status', 'cancelled');
  }

  /** O corpo inteiro; substitui o corpo. */
  changes(changes: SaleUpdate.Fields): this {
    this.body = changes;
    return this;
  }

  protected override decode(reply: RestReply): SaleUpdate.Outcome {
    return this.decoded(reply, { sale: reply.body as SaleDetail });
  }

  override encode(outcome: SaleUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.sale };
  }
}

export namespace SaleUpdate {
  /** O corpo do pedido (os campos ausentes ficam como estão). */
  export interface Fields {
    items?: readonly SaleItemInput[] | undefined;
    customerId?: number | null | undefined;
    status?: 'cancelled' | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** A venda, com os itens. */
    sale: SaleDetail;
  }

  export const Errors = {
    NotFound: SaleErrors.NotFound,
    AlreadyCancelled: SaleErrors.AlreadyCancelled,
    CancelManagerOnly: SaleErrors.CancelManagerOnly,
    DraftOnly: SaleErrors.DraftOnly,
    CustomerMissing: SaleErrors.CustomerMissing,
    ProductMissing: SaleErrors.ProductMissing,
    ServiceMissing: SaleErrors.ServiceMissing,
    DiscountTooHigh: SaleErrors.DiscountTooHigh,
    Invalid: SaleErrors.Invalid,
  } as const;
}
