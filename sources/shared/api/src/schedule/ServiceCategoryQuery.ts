/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services/categories` — the service categories (the schedule's "type"), in the request's language.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { ServiceCategory } from './schedule_types';

/** The service categories. */
export class ServiceCategoryQuery extends RestAction<ServiceCategoryQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/services/categories' };

  protected override decode(reply: RestReply): ServiceCategoryQuery.Outcome {
    return this.decoded(reply, { categories: reply.body as ServiceCategory[] });
  }

  override encode(outcome: ServiceCategoryQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.categories };
  }
}

export namespace ServiceCategoryQuery {
  export interface Outcome extends RestOutcome {
    categories: ServiceCategory[];
  }
}
