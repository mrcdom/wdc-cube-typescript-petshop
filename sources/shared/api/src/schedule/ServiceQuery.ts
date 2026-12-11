/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services` — the service catalog (all, or of one category).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Service } from './schedule_types';

/** The services. */
export class ServiceQuery extends RestAction<ServiceQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/services' };

  /** Only of one category. */
  category(category: string | undefined): this {
    this.queryParams['category'] = category || undefined;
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
