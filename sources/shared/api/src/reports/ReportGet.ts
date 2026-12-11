/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /reports/:name` — a report of the unit (or of the chain) in the period. The shape (table, tree or graph)
 * depends on the report.
 *
 *   const { report } = await new ReportGet().name('catalog').unit(1).period('30d').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ReportErrors, type ReportData, type ReportName, type ReportPeriod } from './report_types';

/** A report. */
export class ReportGet extends RestAction<ReportGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/reports/:name' };

  /** The report. */
  name(name: ReportName): this {
    this.pathParams['name'] = name;
    return this;
  }

  /** The unit (`null`: all of the user's, the chain). */
  unit(unitId: number | null): this {
    this.queryParams['unit'] = unitId ?? undefined;
    return this;
  }

  /** The period. */
  period(period: ReportPeriod): this {
    this.queryParams['period'] = period;
    return this;
  }

  /** The center product (`bought-together`; absent: the best seller). */
  product(productId: number): this {
    this.queryParams['product'] = productId;
    return this;
  }

  /** The pet (`weight`). */
  pet(petId: number): this {
    this.queryParams['pet'] = petId;
    return this;
  }

  protected override decode(reply: RestReply): ReportGet.Outcome {
    return this.decoded(reply, { report: reply.body as ReportData });
  }

  override encode(outcome: ReportGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.report };
  }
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
