/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /servicos` — o catálogo de serviços (todos, ou de uma categoria).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Service } from './schedule_types';

/** Os serviços. */
export class ServiceQuery extends RestAction<ServiceQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/servicos' };

  /** Só de uma categoria. */
  category(category: string | undefined): this {
    this.queryParams['categoria'] = category || undefined;
    return this;
  }

  protected override decode(reply: RestReply): ServiceQuery.Outcome {
    return this.decoded(reply, { services: reply.body as Service[] });
  }

  override encode(outcome: ServiceQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.services };
  }
}

export namespace ServiceQuery {
  export interface Outcome extends RestOutcome {
    services: Service[];
  }
}
