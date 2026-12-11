/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /estoque/:produto/:unidade` — altera o mínimo, o lote e a validade do estoque de um produto numa unidade do
 * usuário (os campos ausentes ficam como estão). Só gerentes. Devolve o estoque gravado.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors, type StockLevel, type StockLevelChanges } from './stock_types';

/** Altera mínimo, lote e validade do estoque. */
export class StockLevelUpdate extends RestAction<StockLevelUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/estoque/:produto/:unidade' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O produto. */
  product(id: number): this {
    this.pathParams['produto'] = id;
    return this;
  }

  /** A unidade (do usuário). */
  unit(id: number): this {
    this.pathParams['unidade'] = id;
    return this;
  }

  /** As alterações (substitui o corpo). */
  fields(fields: StockLevelUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): StockLevelUpdate.Outcome {
    return this.decoded(reply, { level: reply.body as StockLevel });
  }

  override encode(outcome: StockLevelUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.level };
  }
}

export namespace StockLevelUpdate {
  /** O corpo do pedido. */
  export type Fields = StockLevelChanges;

  export interface Outcome extends RestOutcome {
    level: StockLevel;
  }

  export const Errors = {
    NotFound: StockErrors.NotFound,
    Invalid: StockErrors.Invalid,
  } as const;
}
