/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /agenda` — os atendimentos da unidade num intervalo de datas (inclusivo; até 62 dias). Banho e tosa vê a
 * própria agenda.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow, type VisitStatus } from './schedule_types';

/** Os atendimentos da unidade no intervalo. */
export class VisitQuery extends RestAction<VisitQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/agenda' };

  /** A unidade (padrão: a primeira do usuário). */
  unit(unitId: number | undefined): this {
    this.queryParams['unidade'] = unitId;
    return this;
  }

  /** Primeiro dia (padrão: hoje). */
  from(date: string | undefined): this {
    this.queryParams['de'] = date;
    return this;
  }

  /** Último dia (padrão: o primeiro). */
  to(date: string | undefined): this {
    this.queryParams['ate'] = date;
    return this;
  }

  /** Só de um profissional. */
  professional(professionalId: number | undefined): this {
    this.queryParams['profissional'] = professionalId;
    return this;
  }

  /** Só de uma categoria de serviço (o "tipo"). */
  category(category: string | undefined): this {
    this.queryParams['tipo'] = category || undefined;
    return this;
  }

  /** Só nestas situações (lista ou texto separado por vírgula). */
  statuses(statuses: readonly VisitStatus[] | string | undefined): this {
    const text = typeof statuses === 'string' ? statuses : statuses?.join(',');
    this.queryParams['situacao'] = text || undefined;
    return this;
  }

  protected override decode(reply: RestReply): VisitQuery.Outcome {
    return this.decoded(reply, { visits: reply.body as VisitRow[] });
  }

  override encode(outcome: VisitQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visits };
  }
}

export namespace VisitQuery {
  export interface Outcome extends RestOutcome {
    /** Por início e profissional. */
    visits: VisitRow[];
  }

  export const Errors = {
    RangeOrder: ScheduleErrors.RangeOrder,
    RangeMax: ScheduleErrors.RangeMax,
  } as const;
}
