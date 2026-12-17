/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /reports/:name` on the server: the table's report by name (404 if there is none).
 */
import { ReportGet, type ReportData } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { REPORTS } from './report_table';

export class ReportGetImpl extends ApiImpl<ReportGet> {
  constructor() {
    super(ReportGet);
  }

  async execute(action: ReportGet, session: ServerSession): Promise<ReportGet.Outcome> {
    const name = action.name;
    const report = Object.hasOwn(REPORTS, name) ? REPORTS[name] : undefined;
    if (!report) throw fail(ReportGet.Errors.NotFound, 'notFound.report');
    const ctx = { repo: session.repo, user: session.currentUser, i18n: session.i18n, params: action };
    return action.outcome({ report: (await report(ctx)) as ReportData });
  }
}
