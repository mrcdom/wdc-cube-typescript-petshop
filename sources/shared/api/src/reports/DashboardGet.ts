/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /dashboard` — os indicadores do dia, a meta e os agregados do período (padrão `30d`), num pedido só.
 *
 *   const { dashboard } = await new DashboardGet().unit(1).period('7d').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ReportErrors, type DashboardData, type ReportPeriod } from './report_types';

/** O painel. */
export class DashboardGet extends RestAction<DashboardGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/dashboard' };

  /** A unidade (`null`: todas as do usuário). */
  unit(unitId: number | null): this {
    this.queryParams['unit'] = unitId ?? undefined;
    return this;
  }

  /** O período. */
  period(period: ReportPeriod): this {
    this.queryParams['period'] = period;
    return this;
  }

  protected override decode(reply: RestReply): DashboardGet.Outcome {
    return this.decoded(reply, { dashboard: reply.body as DashboardData });
  }

  override encode(outcome: DashboardGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.dashboard };
  }
}

export namespace DashboardGet {
  export interface Outcome extends RestOutcome {
    dashboard: DashboardData;
  }

  export const Errors = {
    UnitMissing: ReportErrors.UnitMissing,
    NotYourUnit: ReportErrors.NotYourUnit,
  } as const;
}
