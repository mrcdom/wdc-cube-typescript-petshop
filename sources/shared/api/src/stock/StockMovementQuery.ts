/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /estoque/movimentos` — os últimos 200 movimentos de uma unidade do usuário (de um produto, ou todos), do mais
 * novo ao mais antigo.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type StockMovement } from './stock_types';

/** Os últimos movimentos de estoque. */
export class StockMovementQuery extends RestAction<StockMovementQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/estoque/movimentos' };

  /** A unidade (do usuário). */
  unit(unit: number | undefined): this {
    this.queryParams['unidade'] = unit;
    return this;
  }

  /** Só os movimentos deste produto. */
  product(product: number | undefined): this {
    this.queryParams['produto'] = product;
    return this;
  }

  protected override decode(reply: RestReply): StockMovementQuery.Outcome {
    return this.decoded(reply, { movements: reply.body as StockMovement[] });
  }

  override encode(outcome: StockMovementQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.movements };
  }
}

export namespace StockMovementQuery {
  export interface Outcome extends RestOutcome {
    movements: StockMovement[];
  }
}
