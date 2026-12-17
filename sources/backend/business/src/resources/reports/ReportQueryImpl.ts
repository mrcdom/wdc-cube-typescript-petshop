/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /reports` on the server: the names in the report table.
 */
import { ReportQuery, type ReportName } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { REPORTS } from './report_table';

export class ReportQueryImpl extends ApiImpl<ReportQuery> {
  constructor() {
    super(ReportQuery);
  }

  async execute(action: ReportQuery, _session: ServerSession): Promise<ReportQuery.Outcome> {
    return action.outcome({ names: Object.keys(REPORTS) as ReportName[] });
  }
}
