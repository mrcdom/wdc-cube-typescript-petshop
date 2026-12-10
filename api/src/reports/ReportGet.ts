/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /relatorios/:nome` — um relatório da unidade (ou da rede) no período. A forma (tabela, árvore ou grafo)
 * depende do relatório.
 *
 *   const { report } = await new ReportGet().name('catalogo').unit(1).period('30d').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ReportErrors, type ReportData, type ReportName, type ReportPeriod } from './report_types';

/** Um relatório. */
export class ReportGet extends RestAction<ReportGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/relatorios/:nome' };

  /** O relatório. */
  name(name: ReportName): this {
    this.pathParams['nome'] = name;
    return this;
  }

  /** A unidade (`null`: todas as do usuário, a rede). */
  unit(unitId: number | null): this {
    this.queryParams['unidade'] = unitId ?? undefined;
    return this;
  }

  /** O período. */
  period(period: ReportPeriod): this {
    this.queryParams['periodo'] = period;
    return this;
  }

  /** O produto do centro (`comprados-juntos`; ausente: o mais vendido). */
  product(productId: number): this {
    this.queryParams['produto'] = productId;
    return this;
  }

  /** O pet (`peso`). */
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
    /** O relatório; a forma (`TableReport`, `TreeReport`, `ReferralsReport`, `BasketReport`) vem do nome. */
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
