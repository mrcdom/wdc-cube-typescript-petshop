/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /vendas` — abre um rascunho (o carrinho do PDV) numa unidade do usuário. 201 com a venda.
 *
 *   const { sale } = await new SaleCreate().unit(1).customer(null).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SaleDetail } from './sale_types';

/** Abre um rascunho. */
export class SaleCreate extends RestAction<SaleCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/vendas' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** A unidade. */
  unit(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** O cliente (`null`: sem cliente). */
  customer(customerId: number | null): this {
    return this.bodyField('customerId', customerId);
  }

  /** O corpo inteiro; substitui o corpo. */
  fields(fields: SaleCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): SaleCreate.Outcome {
    return this.decoded(reply, { sale: reply.body as SaleDetail });
  }

  override encode(outcome: SaleCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.sale };
  }
}

export namespace SaleCreate {
  /** O corpo do pedido. */
  export interface Fields {
    unitId: number;
    customerId?: number | null | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** A venda, com os itens. */
    sale: SaleDetail;
  }

  export const Errors = { CustomerMissing: SaleErrors.CustomerMissing, Invalid: SaleErrors.Invalid } as const;
}
