/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /estoque/inventario` — aplica a contagem do inventário numa unidade do usuário: ajusta o que divergir
 * (um movimento de ajuste por produto). Só gerentes. Devolve quantos foram ajustados.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors } from './stock_types';

/** Aplica a contagem do inventário. */
export class InventoryCreate extends RestAction<InventoryCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/estoque/inventario' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** Todos os campos (substitui o corpo). */
  fields(fields: InventoryCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** A unidade (do usuário). */
  unitId(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** As quantidades contadas. */
  counts(counts: readonly { productId: number; quantity: number }[]): this {
    return this.bodyField('counts', [...counts]);
  }

  protected override decode(reply: RestReply): InventoryCreate.Outcome {
    return this.decoded(reply, { adjusted: (reply.body as { adjusted: number }).adjusted });
  }

  override encode(outcome: InventoryCreate.Outcome): RestResponse {
    return { status: outcome.status, body: { adjusted: outcome.adjusted } };
  }
}

export namespace InventoryCreate {
  /** O corpo do pedido. */
  export type Fields = { unitId: number; counts: { productId: number; quantity: number }[] };

  export interface Outcome extends RestOutcome {
    /** Quantos produtos foram ajustados. */
    adjusted: number;
  }

  export const Errors = {
    NoStock: StockErrors.NoStock,
    Short: StockErrors.Short,
    Invalid: StockErrors.Invalid,
  } as const;
}
