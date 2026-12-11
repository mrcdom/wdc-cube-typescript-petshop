/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services/categories` — the service categories (the schedule's "type"), in the request's language.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { ServiceCategory } from './schedule_types';

/** The service categories. */
export class ServiceCategoryQuery extends RestAction<ServiceCategoryQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/services/categories' };
  static override readonly reply: Reply<ServiceCategoryQuery.Outcome> = Reply.body('categories');
}

export namespace ServiceCategoryQuery {
  export interface Outcome extends RestOutcome {
    categories: ServiceCategory[];
  }
}
