/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /relatorios` — os nomes dos relatórios.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { ReportName } from './report_types';

/** Os relatórios. */
export class ReportQuery extends RestAction<ReportQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/relatorios' };

  protected override decode(reply: RestReply): ReportQuery.Outcome {
    return this.decoded(reply, { names: reply.body as ReportName[] });
  }

  override encode(outcome: ReportQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.names };
  }
}

export namespace ReportQuery {
  export interface Outcome extends RestOutcome {
    names: ReportName[];
  }
}
