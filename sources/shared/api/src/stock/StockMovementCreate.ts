/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /estoque/movimentos` — lança um movimento (entrada, saída ou ajuste; o ajuste pode ser negativo) de um
 * produto numa unidade do usuário. 201 com o estoque como ficou.
 *
 *   const { level } = await new StockMovementCreate().unitId(1).productId(7).kind('in').quantity(10).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from '../catalog/catalog_types';
import { StockErrors, type MovementKind, type StockLevel } from './stock_types';

/** Lança um movimento de estoque. */
export class StockMovementCreate extends RestAction<StockMovementCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/estoque/movimentos' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** Todos os campos (substitui o corpo). */
  fields(fields: StockMovementCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** A unidade (do usuário). */
  unitId(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** O produto. */
  productId(productId: number): this {
    return this.bodyField('productId', productId);
  }

  /** Entrada, saída ou ajuste. */
  kind(kind: MovementKind): this {
    return this.bodyField('kind', kind);
  }

  /** Quantidade (no ajuste, pode ser negativa; nunca zero). */
  quantity(quantity: number): this {
    return this.bodyField('quantity', quantity);
  }

  protected override decode(reply: RestReply): StockMovementCreate.Outcome {
    return this.decoded(reply, { level: reply.body as StockLevel });
  }

  override encode(outcome: StockMovementCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.level };
  }
}

export namespace StockMovementCreate {
  /** O corpo do pedido. */
  export type Fields = { unitId: number; productId: number; kind: MovementKind; quantity: number };

  export interface Outcome extends RestOutcome {
    /** O estoque como ficou. */
    level: StockLevel;
  }

  export const Errors = {
    ProductNotFound: CatalogErrors.ProductNotFound,
    NotFound: StockErrors.NotFound,
    Short: StockErrors.Short,
    QuantityZero: StockErrors.QuantityZero,
    Invalid: StockErrors.Invalid,
  } as const;
}
