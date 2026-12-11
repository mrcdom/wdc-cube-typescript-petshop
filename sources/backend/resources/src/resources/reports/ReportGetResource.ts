/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /reports/:name` on the server: the table's report by name (404 if there is none).
 */
import { ReportGet, type ReportData } from 'petshop-shared-api';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { REPORTS } from './report_table';

export class ReportGetResource extends ReportGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ReportGet.Outcome> {
    const name = String(this.pathParams['name'] ?? '');
    const report = Object.hasOwn(REPORTS, name) ? REPORTS[name] : undefined;
    if (!report) throw fail(ReportGet.Errors.NotFound, 'notFound.report');
    const ctx = { repo: this.deps.repo, user: session.currentUser, i18n: session.i18n, query: this.queryParams };
    return this.outcome({ report: (await report(ctx)) as ReportData });
  }
}
