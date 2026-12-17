/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/facets` — the facets of the customer list under the same filters as `CustomerQuery` (no order, no
 * page): the total, each situation's customers (on today) and each unit's, every facet counted without its own filter.
 *
 *   const { facets } = await new CustomerFacetsGet({ search: 'silva' }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { choice, id, text } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { RestErrors } from '../rest_error';
import { CUSTOMER_SITUATIONS, type CustomerFacets, type CustomerSituation } from './customer_types';

/** The facets of the customer list. */
export class CustomerFacetsGet extends RestAction<CustomerFacetsGet.Outcome, CustomerFacetsGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/customers/facets' };
  static override readonly reply: Reply<CustomerFacetsGet.Outcome> = Reply.body('facets');

  /** Search: all the words in the name, CPF, e-mail or phones. */
  @query('q', text)                                search?: string;
  /** Only those in the situation. */
  @query('situation', choice(CUSTOMER_SITUATIONS)) situation?: CustomerSituation;
  /** Only those of the unit. */
  @query('unit', id)                               unit?: number;
}

export namespace CustomerFacetsGet {
  export interface Outcome extends RestOutcome {
    facets: CustomerFacets;
  }

  export const Errors = {
    BadRequest: RestErrors.BadRequest,
  } as const;
}
