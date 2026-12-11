/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /services` — the service catalog (all, or of one category).
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { Service } from './schedule_types';

/** The services. */
export class ServiceQuery extends RestAction<ServiceQuery.Outcome, ServiceQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/services' };
  static override readonly reply: Reply<ServiceQuery.Outcome> = Reply.body('services');

  // prettier-ignore
  /** Only of one category. */
  @query('category', text) category?: string;
}

export namespace ServiceQuery {
  export interface Outcome extends RestOutcome {
    services: Service[];
  }
}
