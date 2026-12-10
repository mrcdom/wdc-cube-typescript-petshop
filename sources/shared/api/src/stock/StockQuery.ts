/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /estoque` — o estoque de uma unidade do usuário (sem ela, a primeira), só os alertas ou de uma categoria e
 * descendentes.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type StockRow } from './stock_types';

/** O estoque de uma unidade. */
export class StockQuery extends RestAction<StockQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/estoque' };

  /** A unidade (do usuário). */
  unit(unit: number | undefined): this {
    this.queryParams['unidade'] = unit;
    return this;
  }

  /** Só os baixos e zerados. */
  alertsOnly(alertsOnly: boolean | undefined): this {
    this.queryParams['alerta'] = alertsOnly ? 1 : undefined;
    return this;
  }

  /** Só a categoria e as descendentes. */
  category(category: number | undefined): this {
    this.queryParams['categoria'] = category;
    return this;
  }

  protected override decode(reply: RestReply): StockQuery.Outcome {
    return this.decoded(reply, { rows: reply.body as StockRow[] });
  }

  override encode(outcome: StockQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.rows };
  }
}

export namespace StockQuery {
  export interface Outcome extends RestOutcome {
    rows: StockRow[];
  }
}
