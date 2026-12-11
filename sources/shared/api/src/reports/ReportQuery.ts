/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /reports` — the report names.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { ReportName } from './report_types';

/** The reports. */
export class ReportQuery extends RestAction<ReportQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/reports' };
  static override readonly reply: Reply<ReportQuery.Outcome> = Reply.body('names');
}

export namespace ReportQuery {
  export interface Outcome extends RestOutcome {
    names: ReportName[];
  }
}
