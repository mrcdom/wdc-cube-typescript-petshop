/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/export` — all the sales of the query (up to the API cap), sorted, for the presentation to build the
 * CSV. Same filters and order as the list, without paging. Answers JSON (as before): the CSV is built on the client.
 */
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import { SaleFilters } from './sale_filters';
import { SaleErrors, type SalesExport } from './sale_types';

/** All the sales of the query. */
export class SaleExport extends SaleFilters<SaleExport.Outcome, SaleExport> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales/export' };
  static override readonly reply: Reply<SaleExport.Outcome> = Reply.body('rows');
}

export namespace SaleExport {
  export interface Outcome extends RestOutcome {
    /** The rows (up to the cap), how many the query has and the sum of the paid ones. */
    rows: SalesExport;
  }

  export const Errors = { Invalid: SaleErrors.Invalid } as const;
}
