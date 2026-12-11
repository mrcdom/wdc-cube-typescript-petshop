/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /reports/:name` — a report of the unit (or of the chain) in the period. The shape (table, tree or graph)
 * depends on the report.
 *
 *   const { report } = await new ReportGet({ name: 'catalog', unit: 1, period: '30d' }).run(session);
 */
import { RestAction } from '../rest_action';
import { path, query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text, id, choice } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { REPORT_PERIODS, ReportErrors, type ReportData, type ReportName, type ReportPeriod } from './report_types';

/** A report. */
export class ReportGet extends RestAction<ReportGet.Outcome, ReportGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/reports/:name' };
  static override readonly reply: Reply<ReportGet.Outcome> = Reply.body('report');

  // prettier-ignore
  /** The report. */
  @path('name', text)                      name!: ReportName;
  // prettier-ignore
  /** The unit; absent: all of the user's (the chain). */
  @query('unit', id)                       unit?: number;
  // prettier-ignore
  /** The period. */
  @query('period', choice(REPORT_PERIODS)) period?: ReportPeriod;
  // prettier-ignore
  /** `bought-together`: the center product (absent: the best seller). */
  @query('product', id)                    product?: number;
  // prettier-ignore
  /** `weight`: the pet. */
  @query('pet', id)                        pet?: number;
}

export namespace ReportGet {
  export interface Outcome extends RestOutcome {
    /** The report; the shape (`TableReport`, `TreeReport`, `ReferralsReport`, `BasketReport`) comes from the name. */
    report: ReportData;
  }

  export const Errors = {
    NotFound: ReportErrors.ReportNotFound,
    ProductNotFound: ReportErrors.ProductNotFound,
    PetNotFound: ReportErrors.PetNotFound,
    UnitMissing: ReportErrors.UnitMissing,
    NotYourUnit: ReportErrors.NotYourUnit,
  } as const;
}
